import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import type { Queryable } from '@openmaic/storage/document/pg';
import { applySchemaMigrations, type SchemaMigrationSet } from '@openmaic/storage/pg-migrations';
import { getServerPersistenceProvider } from '@/lib/persistence/server-provider';
import { cookiesAreSecure } from '@/lib/server/cookie-secure';
import { instanceKey } from '@/lib/server/secret-box';

export const VEXABOARD_SESSION_COOKIE = 'vexaboard_session';
export const VEXABOARD_OIDC_TX_COOKIE = 'vexaboard_oidc_tx';

export const VEXABOARD_AUTH_SESSIONS_SCHEMA = `
CREATE TABLE IF NOT EXISTS vexaboard_auth_sessions (
  session_id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  issuer TEXT NOT NULL,
  subject TEXT NOT NULL,
  display_name TEXT,
  email TEXT,
  picture_url TEXT,
  roles JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS vexaboard_auth_sessions_owner_idx
  ON vexaboard_auth_sessions (owner_id);

CREATE INDEX IF NOT EXISTS vexaboard_auth_sessions_expires_idx
  ON vexaboard_auth_sessions (expires_at);
`;

export const VEXABOARD_AUTH_SESSIONS_MIGRATIONS: SchemaMigrationSet = {
  store: 'vexaboard-auth-sessions',
  migrations: [
    { version: 1, name: 'baseline', up: VEXABOARD_AUTH_SESSIONS_SCHEMA, transaction: false },
  ],
};

export interface VexaBoardAuthSession {
  readonly sessionId: string;
  readonly ownerId: string;
  readonly issuer: string;
  readonly subject: string;
  readonly displayName: string | null;
  readonly email: string | null;
  readonly pictureUrl: string | null;
  readonly roles: readonly string[];
  readonly expiresAt: Date;
}

export interface OidcTxPayload {
  readonly state: string;
  readonly nonce: string;
  readonly codeVerifier: string;
  readonly returnTo: string;
}

let schemaEnsuredForUrl: string | undefined;
let queryableOverride: Queryable | undefined;

export function setAuthSessionQueryableForTests(queryable?: Queryable): void {
  queryableOverride = queryable;
  schemaEnsuredForUrl = undefined;
}

async function getSessionDb(): Promise<Queryable> {
  if (queryableOverride) {
    if (schemaEnsuredForUrl !== '__override__') {
      await applySchemaMigrations(queryableOverride, VEXABOARD_AUTH_SESSIONS_MIGRATIONS);
      schemaEnsuredForUrl = '__override__';
    }
    return queryableOverride;
  }
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required for VexaBoard OIDC sessions');
  }
  const { pool } = await getServerPersistenceProvider(databaseUrl);
  const queryable = pool as unknown as Queryable;
  if (schemaEnsuredForUrl !== databaseUrl) {
    await applySchemaMigrations(queryable, VEXABOARD_AUTH_SESSIONS_MIGRATIONS);
    schemaEnsuredForUrl = databaseUrl;
  }
  return queryable;
}

export async function ensureAuthSessionsSchema(queryable?: Queryable): Promise<void> {
  const db = queryable ?? (await getSessionDb());
  await applySchemaMigrations(db, VEXABOARD_AUTH_SESSIONS_MIGRATIONS);
}

function signingSecretKey(domain: string): Uint8Array {
  const configured = process.env.OIDC_SESSION_SECRET?.trim();
  const base = configured ? Buffer.from(configured, 'utf8') : instanceKey().key;
  return createHash('sha256').update(domain, 'utf8').update(base).digest();
}

export function readCookieValue(headers: Headers, cookieName: string): string | undefined {
  const raw = headers.get('cookie');
  if (!raw) return undefined;
  const parts = raw.split(';');
  for (const part of parts) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const name = part.slice(0, eq).trim();
    if (name === cookieName) {
      return part.slice(eq + 1).trim();
    }
  }
  return undefined;
}

function secureAttr(): string {
  return cookiesAreSecure() ? '; Secure' : '';
}

export function clearSessionCookieHeader(): string {
  return `${VEXABOARD_SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secureAttr()}`;
}

export function clearOidcTxCookieHeader(): string {
  return `${VEXABOARD_OIDC_TX_COOKIE}=; Path=/api/auth/oidc; HttpOnly; SameSite=Lax; Max-Age=0${secureAttr()}`;
}

export async function signOidcTxCookie(payload: OidcTxPayload): Promise<string> {
  const jwt = await new SignJWT({
    state: payload.state,
    nonce: payload.nonce,
    codeVerifier: payload.codeVerifier,
    returnTo: payload.returnTo,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('10m')
    .sign(signingSecretKey('vexaboard.oidc-tx.v1'));
  return `${VEXABOARD_OIDC_TX_COOKIE}=${jwt}; Path=/api/auth/oidc; HttpOnly; SameSite=Lax; Max-Age=600${secureAttr()}`;
}

export async function verifyOidcTxCookie(headers: Headers): Promise<OidcTxPayload | null> {
  const token = readCookieValue(headers, VEXABOARD_OIDC_TX_COOKIE);
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, signingSecretKey('vexaboard.oidc-tx.v1'), {
      algorithms: ['HS256'],
    });
    if (
      typeof payload.state !== 'string' ||
      typeof payload.nonce !== 'string' ||
      typeof payload.codeVerifier !== 'string' ||
      typeof payload.returnTo !== 'string'
    ) {
      return null;
    }
    return {
      state: payload.state,
      nonce: payload.nonce,
      codeVerifier: payload.codeVerifier,
      returnTo: payload.returnTo,
    };
  } catch {
    return null;
  }
}

export async function createAuthSession(input: {
  ownerId: string;
  issuer: string;
  subject: string;
  displayName?: string | null;
  email?: string | null;
  pictureUrl?: string | null;
  roles: readonly string[];
  ttlSeconds: number;
}): Promise<{ session: VexaBoardAuthSession; setCookie: string }> {
  const db = await getSessionDb();
  const sessionId = randomBytes(24).toString('base64url');
  const nowSec = Math.floor(Date.now() / 1000);
  const expSec = nowSec + input.ttlSeconds;
  const expiresAt = new Date(expSec * 1000);

  await db.query(
    `INSERT INTO vexaboard_auth_sessions
       (session_id, owner_id, issuer, subject, display_name, email, picture_url, roles, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9)`,
    [
      sessionId,
      input.ownerId,
      input.issuer,
      input.subject,
      input.displayName ?? null,
      input.email ?? null,
      input.pictureUrl ?? null,
      JSON.stringify([...input.roles]),
      expiresAt.toISOString(),
    ],
  );

  const jwt = await new SignJWT({ sid: sessionId, oid: input.ownerId })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt(nowSec)
    .setExpirationTime(expSec)
    .sign(signingSecretKey('vexaboard.oidc-session.v1'));

  const setCookie = `${VEXABOARD_SESSION_COOKIE}=${jwt}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${input.ttlSeconds}${secureAttr()}`;
  return {
    session: {
      sessionId,
      ownerId: input.ownerId,
      issuer: input.issuer,
      subject: input.subject,
      displayName: input.displayName ?? null,
      email: input.email ?? null,
      pictureUrl: input.pictureUrl ?? null,
      roles: [...input.roles],
      expiresAt,
    },
    setCookie,
  };
}

export type SessionVerificationResult =
  | { readonly status: 'absent' }
  | { readonly status: 'invalid'; readonly reason: string }
  | { readonly status: 'authenticated'; readonly session: VexaBoardAuthSession };

interface RawSessionRow extends Record<string, unknown> {
  session_id: string;
  owner_id: string;
  issuer: string;
  subject: string;
  display_name: string | null;
  email: string | null;
  picture_url: string | null;
  roles: unknown;
  expires_at: Date | string;
  revoked_at: Date | string | null;
}

export async function verifySessionFromHeaders(
  headers: Headers,
): Promise<SessionVerificationResult> {
  const token = readCookieValue(headers, VEXABOARD_SESSION_COOKIE);
  if (token === undefined) return { status: 'absent' };
  if (!token) return { status: 'invalid', reason: 'empty session cookie' };

  let sessionId: string;
  let ownerId: string;
  try {
    const { payload } = await jwtVerify(token, signingSecretKey('vexaboard.oidc-session.v1'), {
      algorithms: ['HS256'],
    });
    if (typeof payload.sid !== 'string' || typeof payload.oid !== 'string') {
      return { status: 'invalid', reason: 'malformed session token claims' };
    }
    sessionId = payload.sid;
    ownerId = payload.oid;
  } catch {
    return { status: 'invalid', reason: 'invalid or expired session token' };
  }

  const db = await getSessionDb();
  const result = await db.query<RawSessionRow>(
    `SELECT session_id, owner_id, issuer, subject, display_name, email, picture_url, roles, expires_at, revoked_at
       FROM vexaboard_auth_sessions
      WHERE session_id = $1`,
    [sessionId],
  );
  const row = result.rows[0];
  if (!row) return { status: 'invalid', reason: 'session not found' };
  if (row.revoked_at !== null) return { status: 'invalid', reason: 'session revoked' };
  if (row.owner_id !== ownerId) return { status: 'invalid', reason: 'session owner mismatch' };

  const expiresAt = row.expires_at instanceof Date ? row.expires_at : new Date(row.expires_at);
  if (expiresAt.getTime() <= Date.now()) {
    return { status: 'invalid', reason: 'session expired' };
  }

  const roles = Array.isArray(row.roles)
    ? row.roles.filter((r): r is string => typeof r === 'string')
    : [];

  return {
    status: 'authenticated',
    session: {
      sessionId: row.session_id,
      ownerId: row.owner_id,
      issuer: row.issuer,
      subject: row.subject,
      displayName: row.display_name,
      email: row.email,
      pictureUrl: row.picture_url,
      roles,
      expiresAt,
    },
  };
}

export async function revokeSessionFromHeaders(headers: Headers): Promise<boolean> {
  const token = readCookieValue(headers, VEXABOARD_SESSION_COOKIE);
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, signingSecretKey('vexaboard.oidc-session.v1'), {
      algorithms: ['HS256'],
    });
    if (typeof payload.sid !== 'string') return false;
    const db = await getSessionDb();
    const res = await db.query(
      `UPDATE vexaboard_auth_sessions
          SET revoked_at = now()
        WHERE session_id = $1 AND revoked_at IS NULL
        RETURNING session_id`,
      [payload.sid],
    );
    return res.rows.length > 0;
  } catch {
    return false;
  }
}
