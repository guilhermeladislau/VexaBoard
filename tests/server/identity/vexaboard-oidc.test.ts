import { generateKeyPair, SignJWT } from 'jose';
import { PGlite } from '@electric-sql/pglite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Queryable } from '@openmaic/storage/document/pg';
import { resetOwnerAuthenticationForTests } from '@/lib/server/identity/registry';
import { resolveRequestOwner } from '@/lib/server/identity/resolve';
import {
  configureVexaBoardHost,
  resetVexaBoardHostForTests,
} from '@/lib/server/identity/host/boot';
import {
  resolveOidcRuntimeConfig,
  resolveVexaBoardDeploymentMode,
} from '@/lib/server/identity/host/config';
import { setOidcDiscoveryOverridesForTests } from '@/lib/server/identity/host/discovery';
import { deriveOidcOwnerId, isOidcStoredOwnerId } from '@/lib/server/identity/host/owner-id';
import {
  completeOidcCallback,
  logoutOidcSession,
  readAuthSessionSummary,
  sanitizeReturnTo,
  setOidcTokenFetchForTests,
  startOidcLogin,
} from '@/lib/server/identity/host/oidc-flow';
import {
  setAuthSessionQueryableForTests,
  VEXABOARD_OIDC_TX_COOKIE,
  VEXABOARD_SESSION_COOKIE,
} from '@/lib/server/identity/host/session-store';
import { resetPersistenceHooksForTests } from '@/lib/server/persistence-hooks/registry';
import { resetGenerationRunHooksForTests } from '@/lib/server/generation-run-hooks/registry';

const ISSUER = 'https://idp.vexaboard.test';
const CLIENT_ID = 'vexaboard-web';
const CLIENT_SECRET = 'test-client-secret-value';
const REDIRECT_URI = 'https://portal.vexaboard.test/api/auth/oidc/callback';

function extractCookiePair(setCookies: string[], name: string): string {
  const found = setCookies.find((c) => c.startsWith(`${name}=`));
  if (!found) throw new Error(`Missing Set-Cookie for ${name}`);
  return found.split(';')[0]!;
}

describe('VexaBoard deployment modes & OIDC authentication', () => {
  let db: PGlite;
  let queryable: Queryable;

  beforeEach(async () => {
    vi.unstubAllEnvs();
    resetOwnerAuthenticationForTests();
    resetVexaBoardHostForTests();
    resetPersistenceHooksForTests();
    resetGenerationRunHooksForTests();
    db = new PGlite();
    await db.waitReady;
    queryable = {
      query: (text, params) => db.query(text, params) as never,
    };
    setAuthSessionQueryableForTests(queryable);
  });

  afterEach(async () => {
    setOidcDiscoveryOverridesForTests(undefined);
    setOidcTokenFetchForTests(undefined);
    setAuthSessionQueryableForTests(undefined);
    resetOwnerAuthenticationForTests();
    resetVexaBoardHostForTests();
    resetPersistenceHooksForTests();
    resetGenerationRunHooksForTests();
    vi.unstubAllEnvs();
    await db.close();
  });

  it('derives stable, opaque, non-reassignable owner IDs from (issuer, sub)', () => {
    const a1 = deriveOidcOwnerId('https://idp.example.com/', 'sub-123');
    const a2 = deriveOidcOwnerId('https://idp.example.com', 'sub-123');
    const b = deriveOidcOwnerId('https://idp.example.com', 'sub-456');
    const otherIssuer = deriveOidcOwnerId('https://other-idp.example.com', 'sub-123');

    expect(a1).toBe(a2);
    expect(a1).not.toBe(b);
    expect(a1).not.toBe(otherIssuer);
    expect(isOidcStoredOwnerId(a1)).toBe(true);
    expect(a1).not.toContain('sub-123');
  });

  it('sanitizes returnTo to prevent open redirects', () => {
    expect(sanitizeReturnTo('/workspace?view=home')).toBe('/workspace?view=home');
    expect(sanitizeReturnTo('https://evil.example/phish')).toBe('/');
    expect(sanitizeReturnTo('//evil.example/phish')).toBe('/');
    expect(sanitizeReturnTo('/\\evil.example')).toBe('/');
    expect(sanitizeReturnTo('/ok\r\nSet-Cookie: bad=1')).toBe('/');
  });

  it('rejects unsafe or ambiguous public deployment configurations at boot', () => {
    expect(() =>
      resolveVexaBoardDeploymentMode({
        VEXABOARD_DEPLOYMENT_MODE: 'public',
        OWNER_SINGLE_USER: 'true',
      }),
    ).toThrow(/OWNER_SINGLE_USER/);

    expect(() =>
      resolveVexaBoardDeploymentMode({
        VEXABOARD_DEPLOYMENT_MODE: 'public',
        PERSISTENCE_SHARED_OWNER_ID: 'team-1',
      }),
    ).toThrow(/PERSISTENCE_SHARED_OWNER_ID/);

    expect(() =>
      resolveVexaBoardDeploymentMode({
        VEXABOARD_DEPLOYMENT_MODE: 'public',
        OWNER_ANONYMOUS_PREMINT: 'true',
      }),
    ).toThrow(/OWNER_ANONYMOUS_PREMINT/);

    expect(() =>
      resolveOidcRuntimeConfig({
        VEXABOARD_DEPLOYMENT_MODE: 'public',
        NODE_ENV: 'production',
        OIDC_ISSUER_URL: 'http://insecure.example.com',
        OIDC_CLIENT_ID: CLIENT_ID,
        OIDC_CLIENT_SECRET: CLIENT_SECRET,
        OIDC_REDIRECT_URI: REDIRECT_URI,
      }),
    ).toThrow(/https:\/\//);

    expect(() =>
      resolveVexaBoardDeploymentMode({
        NODE_ENV: 'production',
        OPENMAIC_PUBLISH_ADDRESS: '0.0.0.0',
      }),
    ).toThrow(/network-published production server/);
  });

  it('completes OIDC PKCE login, authenticates requests, revokes on logout, and fails closed on invalid/revoked credentials', async () => {
    vi.stubEnv('VEXABOARD_DEPLOYMENT_MODE', 'public');
    vi.stubEnv('OIDC_ISSUER_URL', ISSUER);
    vi.stubEnv('OIDC_CLIENT_ID', CLIENT_ID);
    vi.stubEnv('OIDC_CLIENT_SECRET', CLIENT_SECRET);
    vi.stubEnv('OIDC_REDIRECT_URI', REDIRECT_URI);
    vi.stubEnv('OIDC_SESSION_SECRET', 'super-strong-test-session-secret-at-least-32-chars');
    vi.stubEnv('OWNER_ANONYMOUS_PREMINT', 'false');

    const { privateKey } = await generateKeyPair('RS256');

    setOidcDiscoveryOverridesForTests({
      fetch: async () =>
        Response.json({
          issuer: ISSUER,
          authorization_endpoint: `${ISSUER}/authorize`,
          token_endpoint: `${ISSUER}/token`,
          jwks_uri: `${ISSUER}/jwks`,
        }),
      verifyJwt: async (token, options) => {
        const parts = token.split('.');
        const payload = JSON.parse(Buffer.from(parts[1]!, 'base64url').toString('utf8')) as Record<
          string,
          unknown
        >;
        if (payload.iss !== options.issuer || payload.aud !== options.audience) {
          throw new Error('claim mismatch');
        }
        return payload;
      },
    });

    configureVexaBoardHost();

    // 1. Missing credentials fail closed with 401
    const unauth = await resolveRequestOwner({ headers: new Headers() });
    expect(unauth).toEqual({ ok: false, status: 401, code: 'INVALID_CREDENTIAL' });

    // 2. Start OIDC login -> 302 to IdP with state, nonce, PKCE S256, and signed tx cookie
    const loginRes = await startOidcLogin(
      new Request('https://portal.vexaboard.test/api/auth/oidc/login?returnTo=/workspace'),
    );
    expect(loginRes.status).toBe(302);
    const location = new URL(loginRes.headers.get('location')!);
    expect(location.origin + location.pathname).toBe(`${ISSUER}/authorize`);
    const state = location.searchParams.get('state')!;
    const nonce = location.searchParams.get('nonce')!;
    expect(location.searchParams.get('code_challenge_method')).toBe('S256');
    const txCookie = extractCookiePair(loginRes.headers.getSetCookie(), VEXABOARD_OIDC_TX_COOKIE);

    // 3. Mismatched state is refused with 401
    const badStateRes = await completeOidcCallback(
      new Request(`${REDIRECT_URI}?code=abc&state=wrong-state`, {
        headers: { cookie: txCookie },
      }),
    );
    expect(badStateRes.status).toBe(401);

    // 4. Valid callback exchanges code + verifies id_token + sets signed HttpOnly session cookie
    const idToken = await new SignJWT({
      sub: 'alice-sub-001',
      name: 'Alice Silva',
      email: 'alice@example.com',
      nonce,
    })
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuer(ISSUER)
      .setAudience(CLIENT_ID)
      .setIssuedAt()
      .setExpirationTime('10m')
      .sign(privateKey);

    setOidcTokenFetchForTests(async () => Response.json({ id_token: idToken }));

    const callbackRes = await completeOidcCallback(
      new Request(`${REDIRECT_URI}?code=valid-code&state=${encodeURIComponent(state)}`, {
        headers: { cookie: txCookie },
      }),
    );
    expect(callbackRes.status).toBe(302);
    expect(callbackRes.headers.get('location')).toBe('https://portal.vexaboard.test/workspace');
    const sessionCookie = extractCookiePair(
      callbackRes.headers.getSetCookie(),
      VEXABOARD_SESSION_COOKIE,
    );

    // 5. Authenticated request resolves Alice's verified stable ownerId
    const expectedOwnerId = deriveOidcOwnerId(ISSUER, 'alice-sub-001');
    const authOutcome = await resolveRequestOwner({
      headers: new Headers({ cookie: sessionCookie }),
    });
    expect(authOutcome.ok).toBe(true);
    if (authOutcome.ok) {
      expect(authOutcome.principal.ownerId).toBe(expectedOwnerId);
      expect(authOutcome.principal.kind).toBe('user');
      expect(authOutcome.principal.assurance).toBe('verified');
    }

    // 6. Session summary exposes safe profile without leaking ownerId or sub
    const summary = await readAuthSessionSummary(new Headers({ cookie: sessionCookie }));
    expect(summary.authenticated).toBe(true);
    expect(summary.user?.name).toBe('Alice Silva');
    expect(JSON.stringify(summary)).not.toContain(expectedOwnerId);
    expect(JSON.stringify(summary)).not.toContain('alice-sub-001');

    // 7. Tampered cookie fails closed with 401
    const tampered = await resolveRequestOwner({
      headers: new Headers({ cookie: `${VEXABOARD_SESSION_COOKIE}=tampered.jwt.value` }),
    });
    expect(tampered).toEqual({ ok: false, status: 401, code: 'INVALID_CREDENTIAL' });

    // 8. Logout revokes session in PostgreSQL; replaying old cookie fails closed with 401
    const logoutRes = await logoutOidcSession(
      new Request('https://portal.vexaboard.test/api/auth/oidc/logout', {
        method: 'POST',
        headers: {
          cookie: sessionCookie,
          'sec-fetch-site': 'same-origin',
          'content-type': 'application/json',
        },
        body: '{}',
      }),
    );
    expect(logoutRes.status).toBe(200);

    const replayed = await resolveRequestOwner({
      headers: new Headers({ cookie: sessionCookie }),
    });
    expect(replayed).toEqual({ ok: false, status: 401, code: 'INVALID_CREDENTIAL' });
  });
});
