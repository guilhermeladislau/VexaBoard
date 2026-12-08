import 'server-only';
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import type { OidcRuntimeConfig } from './config';

export interface OidcProviderMetadata {
  readonly issuer: string;
  readonly authorizationEndpoint: string;
  readonly tokenEndpoint: string;
  readonly jwksUri: string;
  readonly endSessionEndpoint?: string;
}

interface CachedDiscovery {
  readonly metadata: OidcProviderMetadata;
  readonly expiresAt: number;
}

const DISCOVERY_TTL_MS = 10 * 60 * 1000;
const DISCOVERY_TIMEOUT_MS = 10_000;

const discoveryCache = new Map<string, CachedDiscovery>();
const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

type FetchLike = (input: string | URL, init?: RequestInit) => Promise<Response>;
type TokenVerifier = (
  token: string,
  options: { issuer: string; audience: string; jwksUri: string },
) => Promise<JWTPayload>;

let fetchOverride: FetchLike | undefined;
let verifierOverride: TokenVerifier | undefined;

export function setOidcDiscoveryOverridesForTests(overrides?: {
  fetch?: FetchLike;
  verifyJwt?: TokenVerifier;
}): void {
  fetchOverride = overrides?.fetch;
  verifierOverride = overrides?.verifyJwt;
  discoveryCache.clear();
  jwksCache.clear();
}

export async function discoverOidcMetadata(
  config: OidcRuntimeConfig,
): Promise<OidcProviderMetadata> {
  if (
    config.authorizationEndpointOverride &&
    config.tokenEndpointOverride &&
    config.jwksUriOverride
  ) {
    return {
      issuer: config.issuerUrl,
      authorizationEndpoint: config.authorizationEndpointOverride,
      tokenEndpoint: config.tokenEndpointOverride,
      jwksUri: config.jwksUriOverride,
      ...(config.endSessionEndpointOverride
        ? { endSessionEndpoint: config.endSessionEndpointOverride }
        : {}),
    };
  }

  const cached = discoveryCache.get(config.issuerUrl);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.metadata;
  }

  const url = `${config.issuerUrl}/.well-known/openid-configuration`;
  const doFetch = fetchOverride ?? fetch;
  const response = await doFetch(url, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(DISCOVERY_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`OIDC discovery failed (${response.status}) at ${url}`);
  }
  const raw = (await response.json()) as Record<string, unknown>;
  const issuer = typeof raw.issuer === 'string' ? raw.issuer.trim().replace(/\/+$/, '') : '';
  if (issuer !== config.issuerUrl) {
    throw new Error(
      `OIDC discovery issuer mismatch: expected ${JSON.stringify(config.issuerUrl)}, got ${JSON.stringify(raw.issuer)}`,
    );
  }
  const authorizationEndpoint =
    config.authorizationEndpointOverride ||
    (typeof raw.authorization_endpoint === 'string' ? raw.authorization_endpoint : '');
  const tokenEndpoint =
    config.tokenEndpointOverride ||
    (typeof raw.token_endpoint === 'string' ? raw.token_endpoint : '');
  const jwksUri =
    config.jwksUriOverride || (typeof raw.jwks_uri === 'string' ? raw.jwks_uri : '');
  const endSessionEndpoint =
    config.endSessionEndpointOverride ||
    (typeof raw.end_session_endpoint === 'string' ? raw.end_session_endpoint : undefined);

  if (!authorizationEndpoint || !tokenEndpoint || !jwksUri) {
    throw new Error(
      'OIDC discovery document is missing required authorization_endpoint, token_endpoint, or jwks_uri.',
    );
  }

  const metadata: OidcProviderMetadata = {
    issuer,
    authorizationEndpoint,
    tokenEndpoint,
    jwksUri,
    ...(endSessionEndpoint ? { endSessionEndpoint } : {}),
  };
  discoveryCache.set(config.issuerUrl, {
    metadata,
    expiresAt: Date.now() + DISCOVERY_TTL_MS,
  });
  return metadata;
}

function getJwks(jwksUri: string): ReturnType<typeof createRemoteJWKSet> {
  let jwks = jwksCache.get(jwksUri);
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(jwksUri));
    jwksCache.set(jwksUri, jwks);
  }
  return jwks;
}

export async function verifyOidcJwt(
  token: string,
  options: { issuer: string; audience: string; jwksUri: string },
): Promise<JWTPayload> {
  if (verifierOverride) {
    return verifierOverride(token, options);
  }
  const jwks = getJwks(options.jwksUri);
  const { payload } = await jwtVerify(token, jwks, {
    issuer: [options.issuer, `${options.issuer}/`],
    audience: options.audience,
  });
  return payload;
}
