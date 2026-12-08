import 'server-only';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { isSameOriginJsonRequest } from '@/lib/persistence/owner-claim-http';
import {
  resolveOidcRuntimeConfig,
  resolveVexaBoardDeploymentMode,
  type VexaBoardDeploymentMode,
} from './config';
import { discoverOidcMetadata, verifyOidcJwt } from './discovery';
import { rolesForOidcSubject } from './methods';
import { deriveOidcOwnerId } from './owner-id';
import {
  clearOidcTxCookieHeader,
  clearSessionCookieHeader,
  createAuthSession,
  revokeSessionFromHeaders,
  signOidcTxCookie,
  verifyOidcTxCookie,
  verifySessionFromHeaders,
} from './session-store';

export interface ClientAuthSessionSummary {
  readonly mode: VexaBoardDeploymentMode;
  readonly authenticated: boolean;
  readonly loginPath: string;
  readonly logoutPath: string;
  readonly user?: {
    readonly name?: string;
    readonly email?: string;
    readonly avatarUrl?: string;
  };
}

let tokenFetchOverride: ((input: string | URL, init?: RequestInit) => Promise<Response>) | undefined;

export function setOidcTokenFetchForTests(
  fn?: (input: string | URL, init?: RequestInit) => Promise<Response>,
): void {
  tokenFetchOverride = fn;
}

/** Validate internal redirect targets to prevent open redirects. */
export function sanitizeReturnTo(raw: string | null | undefined): string {
  const value = raw?.trim() ?? '';
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) {
    return '/';
  }
  if (/[\r\n\u0000]/.test(value)) return '/';
  return value;
}

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function pkceChallenge(codeVerifier: string): string {
  return createHash('sha256').update(codeVerifier, 'ascii').digest('base64url');
}

function resolvePublicOrigin(request: Request, fallbackRedirectUri?: string): string {
  const configured = process.env.VEXABOARD_PUBLIC_URL?.trim().replace(/\/+$/, '');
  if (configured) return configured;
  if (fallbackRedirectUri) {
    try {
      return new URL(fallbackRedirectUri).origin;
    } catch {
      // fall through
    }
  }
  return new URL(request.url).origin;
}

export async function startOidcLogin(request: Request): Promise<Response> {
  const mode = resolveVexaBoardDeploymentMode();
  if (mode !== 'public') {
    return NextResponse.json(
      { error: { code: 'OIDC_NOT_ENABLED', message: 'OIDC login is only enabled in public mode' } },
      { status: 404, headers: { 'cache-control': 'no-store' } },
    );
  }

  const config = resolveOidcRuntimeConfig();
  const metadata = await discoverOidcMetadata(config);
  const url = new URL(request.url);
  const returnTo = sanitizeReturnTo(url.searchParams.get('returnTo'));

  const state = randomBytes(32).toString('base64url');
  const nonce = randomBytes(32).toString('base64url');
  const codeVerifier = randomBytes(32).toString('base64url');
  const codeChallenge = pkceChallenge(codeVerifier);

  const authUrl = new URL(metadata.authorizationEndpoint);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('client_id', config.clientId);
  authUrl.searchParams.set('redirect_uri', config.redirectUri);
  authUrl.searchParams.set('scope', config.scopes);
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('nonce', nonce);
  authUrl.searchParams.set('code_challenge', codeChallenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');

  const txCookie = await signOidcTxCookie({ state, nonce, codeVerifier, returnTo });
  const response = NextResponse.redirect(authUrl.toString(), { status: 302 });
  response.headers.set('cache-control', 'no-store');
  response.headers.append('set-cookie', txCookie);
  return response;
}

export async function completeOidcCallback(request: Request): Promise<Response> {
  const mode = resolveVexaBoardDeploymentMode();
  if (mode !== 'public') {
    return NextResponse.json(
      { error: { code: 'OIDC_NOT_ENABLED', message: 'OIDC login is only enabled in public mode' } },
      { status: 404, headers: { 'cache-control': 'no-store' } },
    );
  }

  const config = resolveOidcRuntimeConfig();
  const url = new URL(request.url);
  const errorParam = url.searchParams.get('error');
  const clearTx = clearOidcTxCookieHeader();

  if (errorParam) {
    return NextResponse.json(
      { error: { code: 'OIDC_LOGIN_REFUSED', message: 'Authentication was cancelled or refused' } },
      { status: 401, headers: { 'cache-control': 'no-store', 'set-cookie': clearTx } },
    );
  }

  const code = url.searchParams.get('code')?.trim() ?? '';
  const state = url.searchParams.get('state')?.trim() ?? '';
  if (!code || !state) {
    return NextResponse.json(
      { error: { code: 'INVALID_OIDC_CALLBACK', message: 'Missing code or state parameter' } },
      { status: 400, headers: { 'cache-control': 'no-store', 'set-cookie': clearTx } },
    );
  }

  const tx = await verifyOidcTxCookie(request.headers);
  if (!tx || !safeEqualString(tx.state, state)) {
    return NextResponse.json(
      { error: { code: 'INVALID_OIDC_STATE', message: 'Invalid or expired authentication state' } },
      { status: 401, headers: { 'cache-control': 'no-store', 'set-cookie': clearTx } },
    );
  }

  const metadata = await discoverOidcMetadata(config);
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: config.redirectUri,
    code_verifier: tx.codeVerifier,
  });

  const tokenHeaders: Record<string, string> = {
    'content-type': 'application/x-www-form-urlencoded',
    accept: 'application/json',
  };

  if (config.tokenAuthMethod === 'client_secret_basic' && config.clientSecret) {
    const basic = Buffer.from(
      `${encodeURIComponent(config.clientId)}:${encodeURIComponent(config.clientSecret)}`,
      'utf8',
    ).toString('base64');
    tokenHeaders.authorization = `Basic ${basic}`;
  } else {
    body.set('client_id', config.clientId);
    if (config.tokenAuthMethod === 'client_secret_post' && config.clientSecret) {
      body.set('client_secret', config.clientSecret);
    }
  }

  const doFetch = tokenFetchOverride ?? fetch;
  const tokenRes = await doFetch(metadata.tokenEndpoint, {
    method: 'POST',
    headers: tokenHeaders,
    body: body.toString(),
    signal: AbortSignal.timeout(15_000),
  });

  if (!tokenRes.ok) {
    return NextResponse.json(
      { error: { code: 'OIDC_TOKEN_EXCHANGE_FAILED', message: 'Token exchange failed' } },
      { status: 401, headers: { 'cache-control': 'no-store', 'set-cookie': clearTx } },
    );
  }

  const tokenJson = (await tokenRes.json()) as { id_token?: unknown };
  const idToken = typeof tokenJson.id_token === 'string' ? tokenJson.id_token : '';
  if (!idToken) {
    return NextResponse.json(
      { error: { code: 'OIDC_MISSING_ID_TOKEN', message: 'Identity provider omitted id_token' } },
      { status: 401, headers: { 'cache-control': 'no-store', 'set-cookie': clearTx } },
    );
  }

  let claims: Record<string, unknown>;
  try {
    claims = (await verifyOidcJwt(idToken, {
      issuer: metadata.issuer,
      audience: config.clientId,
      jwksUri: metadata.jwksUri,
    })) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: { code: 'OIDC_INVALID_ID_TOKEN', message: 'Failed to verify id_token' } },
      { status: 401, headers: { 'cache-control': 'no-store', 'set-cookie': clearTx } },
    );
  }

  const tokenNonce = typeof claims.nonce === 'string' ? claims.nonce : '';
  if (!tokenNonce || !safeEqualString(tokenNonce, tx.nonce)) {
    return NextResponse.json(
      { error: { code: 'OIDC_NONCE_MISMATCH', message: 'ID token nonce mismatch' } },
      { status: 401, headers: { 'cache-control': 'no-store', 'set-cookie': clearTx } },
    );
  }

  const sub = typeof claims.sub === 'string' ? claims.sub.trim() : '';
  if (!sub) {
    return NextResponse.json(
      { error: { code: 'OIDC_MISSING_SUB', message: 'ID token missing sub claim' } },
      { status: 401, headers: { 'cache-control': 'no-store', 'set-cookie': clearTx } },
    );
  }

  const ownerId = deriveOidcOwnerId(metadata.issuer, sub);
  const displayName =
    typeof claims.name === 'string'
      ? claims.name.trim() || null
      : typeof claims.preferred_username === 'string'
        ? claims.preferred_username.trim() || null
        : null;
  const email = typeof claims.email === 'string' ? claims.email.trim() || null : null;
  const pictureUrl =
    typeof claims.picture === 'string' && /^https?:\/\//i.test(claims.picture)
      ? claims.picture
      : null;
  const roles = rolesForOidcSubject(config, sub);

  const { setCookie } = await createAuthSession({
    ownerId,
    issuer: metadata.issuer,
    subject: sub,
    displayName,
    email,
    pictureUrl,
    roles,
    ttlSeconds: config.sessionTtlSeconds,
  });

  const redirectTarget = new URL(
    sanitizeReturnTo(tx.returnTo),
    resolvePublicOrigin(request, config.redirectUri),
  );
  const response = NextResponse.redirect(redirectTarget.toString(), { status: 302 });
  response.headers.set('cache-control', 'no-store');
  response.headers.append('set-cookie', clearTx);
  response.headers.append('set-cookie', setCookie);
  return response;
}

export async function logoutOidcSession(request: Request): Promise<Response> {
  const mode = resolveVexaBoardDeploymentMode();
  if (mode !== 'public') {
    return NextResponse.json(
      { error: { code: 'OIDC_NOT_ENABLED', message: 'OIDC logout is only enabled in public mode' } },
      { status: 404, headers: { 'cache-control': 'no-store' } },
    );
  }

  const fetchSite = request.headers.get('sec-fetch-site');
  if (
    (fetchSite && fetchSite !== 'same-origin') ||
    (!fetchSite && !isSameOriginJsonRequest(request))
  ) {
    return NextResponse.json(
      { error: { code: 'CSRF_REFUSED', message: 'Cross-origin logout request refused' } },
      { status: 403, headers: { 'cache-control': 'no-store' } },
    );
  }

  await revokeSessionFromHeaders(request.headers);

  let redirectUrl = '/';
  try {
    const config = resolveOidcRuntimeConfig();
    if (config.endSessionRedirectUrl) {
      redirectUrl = config.endSessionRedirectUrl;
    }
  } catch {
    // ignore
  }

  const response = NextResponse.json(
    { ok: true, redirectUrl },
    { status: 200, headers: { 'cache-control': 'private, no-store' } },
  );
  response.headers.append('set-cookie', clearSessionCookieHeader());
  return response;
}

export async function readAuthSessionSummary(headers: Headers): Promise<ClientAuthSessionSummary> {
  let mode: VexaBoardDeploymentMode = 'anonymous-dev';
  try {
    mode = resolveVexaBoardDeploymentMode();
  } catch {
    mode = 'anonymous-dev';
  }

  if (mode !== 'public') {
    return {
      mode,
      authenticated: true,
      loginPath: '/api/auth/oidc/login',
      logoutPath: '/api/auth/oidc/logout',
    };
  }

  const verified = await verifySessionFromHeaders(headers);
  if (verified.status !== 'authenticated') {
    return {
      mode,
      authenticated: false,
      loginPath: '/api/auth/oidc/login',
      logoutPath: '/api/auth/oidc/logout',
    };
  }

  const { session } = verified;
  return {
    mode,
    authenticated: true,
    loginPath: '/api/auth/oidc/login',
    logoutPath: '/api/auth/oidc/logout',
    user: {
      ...(session.displayName ? { name: session.displayName } : {}),
      ...(session.email ? { email: session.email } : {}),
      ...(session.pictureUrl ? { avatarUrl: session.pictureUrl } : {}),
    },
  };
}
