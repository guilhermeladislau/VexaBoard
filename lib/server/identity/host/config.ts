import 'server-only';
import { InvalidBootConfigurationError as BootConfigurationError } from '@/lib/server/boot-configuration-error';

export type VexaBoardDeploymentMode = 'public' | 'personal' | 'shared-team' | 'anonymous-dev';

export type OidcTokenAuthMethod = 'client_secret_basic' | 'client_secret_post' | 'none';

export interface OidcRuntimeConfig {
  readonly issuerUrl: string;
  readonly clientId: string;
  readonly clientSecret?: string;
  readonly tokenAuthMethod: OidcTokenAuthMethod;
  readonly redirectUri: string;
  readonly scopes: string;
  readonly sessionTtlSeconds: number;
  readonly allowCoursePublish: boolean;
  readonly adminSubjects: ReadonlySet<string>;
  readonly bearerEnabled: boolean;
  readonly apiAudience: string;
  readonly endSessionRedirectUrl?: string;
  readonly authorizationEndpointOverride?: string;
  readonly tokenEndpointOverride?: string;
  readonly jwksUriOverride?: string;
  readonly endSessionEndpointOverride?: string;
}

const VALID_MODES = new Set<VexaBoardDeploymentMode>([
  'public',
  'personal',
  'shared-team',
  'anonymous-dev',
]);

const VALID_TOKEN_AUTH_METHODS = new Set<OidcTokenAuthMethod>([
  'client_secret_basic',
  'client_secret_post',
  'none',
]);

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '']);

function isTruthyEnv(value: string | undefined): boolean {
  const normalized = value?.trim().toLowerCase();
  return normalized === 'true' || normalized === '1';
}

function isFalsyEnv(value: string | undefined): boolean {
  const normalized = value?.trim().toLowerCase();
  return normalized === 'false' || normalized === '0';
}

function parsePositiveInt(
  raw: string | undefined,
  fallback: number,
  name: string,
  max = Number.MAX_SAFE_INTEGER,
): number {
  const trimmed = raw?.trim();
  if (!trimmed) return fallback;
  if (!/^\d+$/.test(trimmed)) {
    throw new BootConfigurationError(`${name} must be a positive integer, got ${JSON.stringify(raw)}.`);
  }
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value < 1 || value > max) {
    throw new BootConfigurationError(`${name} must be between 1 and ${max}, got ${value}.`);
  }
  return value;
}

export function normalizeIssuerUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new BootConfigurationError(`OIDC_ISSUER_URL must be a valid URL, got ${JSON.stringify(raw)}.`);
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new BootConfigurationError(
      `OIDC_ISSUER_URL must use https:// or http://, got ${JSON.stringify(raw)}.`,
    );
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new BootConfigurationError(
      'OIDC_ISSUER_URL must not contain credentials, query parameters, or fragments.',
    );
  }
  return parsed.toString().replace(/\/+$/, '');
}

/**
 * Resolve the effective VexaBoard deployment mode from environment variables.
 * Throws BootConfigurationError on ambiguous or unsafe combinations.
 */
export function resolveVexaBoardDeploymentMode(
  env: Readonly<Record<string, string | undefined>> = process.env,
): VexaBoardDeploymentMode {
  const explicitRaw = env.VEXABOARD_DEPLOYMENT_MODE?.trim().toLowerCase();
  const hasOidcIssuer = Boolean(env.OIDC_ISSUER_URL?.trim());
  const hasSingleUser = isTruthyEnv(env.OWNER_SINGLE_USER);
  const hasSharedOwner = Boolean(env.PERSISTENCE_SHARED_OWNER_ID?.trim());

  let mode: VexaBoardDeploymentMode;
  if (explicitRaw) {
    if (!VALID_MODES.has(explicitRaw as VexaBoardDeploymentMode)) {
      throw new BootConfigurationError(
        `VEXABOARD_DEPLOYMENT_MODE must be one of "public", "personal", "shared-team", or "anonymous-dev", got ${JSON.stringify(env.VEXABOARD_DEPLOYMENT_MODE)}.`,
      );
    }
    mode = explicitRaw as VexaBoardDeploymentMode;
  } else if (hasOidcIssuer) {
    mode = 'public';
  } else if (hasSingleUser) {
    mode = 'personal';
  } else if (hasSharedOwner) {
    mode = 'shared-team';
  } else {
    mode = 'anonymous-dev';
  }

  if (mode === 'public') {
    if (hasSingleUser) {
      throw new BootConfigurationError(
        'Public multi-account mode cannot run with OWNER_SINGLE_USER=true. Unset OWNER_SINGLE_USER or set OWNER_SINGLE_USER=false.',
      );
    }
    if (hasSharedOwner) {
      throw new BootConfigurationError(
        'Public multi-account mode cannot run with PERSISTENCE_SHARED_OWNER_ID. Unset PERSISTENCE_SHARED_OWNER_ID so each signed-in account owns its own isolated library.',
      );
    }
    if (isTruthyEnv(env.OWNER_ANONYMOUS_PREMINT)) {
      throw new BootConfigurationError(
        'Public multi-account mode disables anonymous fallback and requires OWNER_ANONYMOUS_PREMINT=false (or unset).',
      );
    }
  }

  if (mode === 'personal' && hasSharedOwner) {
    throw new BootConfigurationError(
      'PERSISTENCE_SHARED_OWNER_ID and OWNER_SINGLE_USER=true are both set (VEXABOARD_DEPLOYMENT_MODE=personal cannot be combined with PERSISTENCE_SHARED_OWNER_ID).',
    );
  }

  if (mode === 'anonymous-dev' && env.NODE_ENV === 'production') {
    const publishAddress = (env.OPENMAIC_PUBLISH_ADDRESS ?? '').trim().toLowerCase();
    if (publishAddress && !LOOPBACK_HOSTS.has(publishAddress)) {
      throw new BootConfigurationError(
        'Refusing to start a network-published production server in anonymous-dev mode. ' +
          'Set VEXABOARD_DEPLOYMENT_MODE=public with OIDC_* for multi-account deployments, ' +
          'or VEXABOARD_DEPLOYMENT_MODE=personal with OWNER_SINGLE_USER=true and ACCESS_CODE for a personal server.',
      );
    }
  }

  return mode;
}

/**
 * Parse and validate OIDC configuration. Required when mode === 'public'.
 */
export function resolveOidcRuntimeConfig(
  env: Readonly<Record<string, string | undefined>> = process.env,
): OidcRuntimeConfig {
  const rawIssuer = env.OIDC_ISSUER_URL?.trim();
  if (!rawIssuer) {
    throw new BootConfigurationError(
      'VEXABOARD_DEPLOYMENT_MODE=public requires OIDC_ISSUER_URL to be configured.',
    );
  }
  const issuerUrl = normalizeIssuerUrl(rawIssuer);
  const allowLocalNetworks = isTruthyEnv(env.ALLOW_LOCAL_NETWORKS);
  if (env.NODE_ENV === 'production' && !allowLocalNetworks && !issuerUrl.startsWith('https://')) {
    throw new BootConfigurationError(
      'OIDC_ISSUER_URL must use https:// in production (unless ALLOW_LOCAL_NETWORKS=true is explicitly set for local/internal testing).',
    );
  }

  const clientId = env.OIDC_CLIENT_ID?.trim();
  if (!clientId) {
    throw new BootConfigurationError(
      'VEXABOARD_DEPLOYMENT_MODE=public requires OIDC_CLIENT_ID to be configured.',
    );
  }

  const rawAuthMethod = (env.OIDC_TOKEN_AUTH_METHOD?.trim().toLowerCase() ||
    (env.OIDC_CLIENT_SECRET?.trim() ? 'client_secret_basic' : '')) as OidcTokenAuthMethod | '';
  if (!rawAuthMethod || !VALID_TOKEN_AUTH_METHODS.has(rawAuthMethod)) {
    throw new BootConfigurationError(
      'OIDC_CLIENT_SECRET is required (or set OIDC_TOKEN_AUTH_METHOD=none for a public PKCE OIDC client).',
    );
  }
  const clientSecret = env.OIDC_CLIENT_SECRET?.trim() || undefined;
  if (rawAuthMethod !== 'none' && !clientSecret) {
    throw new BootConfigurationError(
      `OIDC_TOKEN_AUTH_METHOD=${rawAuthMethod} requires OIDC_CLIENT_SECRET.`,
    );
  }

  const explicitRedirect = env.OIDC_REDIRECT_URI?.trim();
  const publicUrl = env.VEXABOARD_PUBLIC_URL?.trim().replace(/\/+$/, '');
  const redirectUri = explicitRedirect || (publicUrl ? `${publicUrl}/api/auth/oidc/callback` : '');
  if (!redirectUri) {
    throw new BootConfigurationError(
      'Public OIDC mode requires OIDC_REDIRECT_URI or VEXABOARD_PUBLIC_URL to be configured.',
    );
  }
  try {
    const parsedRedirect = new URL(redirectUri);
    if (parsedRedirect.protocol !== 'https:' && parsedRedirect.protocol !== 'http:') {
      throw new Error('bad protocol');
    }
  } catch {
    throw new BootConfigurationError(
      `OIDC_REDIRECT_URI / VEXABOARD_PUBLIC_URL produced an invalid redirect URI: ${JSON.stringify(redirectUri)}.`,
    );
  }

  const sessionSecret = env.OIDC_SESSION_SECRET?.trim();
  if (sessionSecret && sessionSecret.length < 32) {
    throw new BootConfigurationError('OIDC_SESSION_SECRET must be at least 32 characters long.');
  }

  const scopes = env.OIDC_SCOPES?.trim() || 'openid profile email';
  if (!scopes.split(/\s+/).includes('openid')) {
    throw new BootConfigurationError('OIDC_SCOPES must include "openid".');
  }

  const sessionTtlSeconds = parsePositiveInt(
    env.OIDC_SESSION_TTL_SECONDS,
    86_400,
    'OIDC_SESSION_TTL_SECONDS',
    30 * 86_400,
  );

  const allowCoursePublish = !isFalsyEnv(env.OIDC_ALLOW_COURSE_PUBLISH);
  const adminSubjects = new Set(
    (env.OIDC_ADMIN_SUBS ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );

  const bearerEnabled = isTruthyEnv(env.OIDC_BEARER_ENABLED);
  const apiAudience = env.OIDC_API_AUDIENCE?.trim() || clientId;
  const endSessionRedirectUrl = env.OIDC_END_SESSION_REDIRECT?.trim() || undefined;

  return {
    issuerUrl,
    clientId,
    ...(clientSecret ? { clientSecret } : {}),
    tokenAuthMethod: rawAuthMethod,
    redirectUri,
    scopes,
    sessionTtlSeconds,
    allowCoursePublish,
    adminSubjects,
    bearerEnabled,
    apiAudience,
    ...(endSessionRedirectUrl ? { endSessionRedirectUrl } : {}),
    ...(env.OIDC_AUTHORIZATION_ENDPOINT?.trim()
      ? { authorizationEndpointOverride: env.OIDC_AUTHORIZATION_ENDPOINT.trim() }
      : {}),
    ...(env.OIDC_TOKEN_ENDPOINT?.trim()
      ? { tokenEndpointOverride: env.OIDC_TOKEN_ENDPOINT.trim() }
      : {}),
    ...(env.OIDC_JWKS_URI?.trim() ? { jwksUriOverride: env.OIDC_JWKS_URI.trim() } : {}),
    ...(env.OIDC_END_SESSION_ENDPOINT?.trim()
      ? { endSessionEndpointOverride: env.OIDC_END_SESSION_ENDPOINT.trim() }
      : {}),
  };
}
