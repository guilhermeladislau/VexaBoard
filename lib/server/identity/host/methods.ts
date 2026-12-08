import 'server-only';
import {
  OWNER_ROLES,
  type OwnerAuthMethod,
  type OwnerAuthMethodResult,
  type OwnerAuthRequest,
} from '@/lib/server/identity';
import { resolveOidcRuntimeConfig, type OidcRuntimeConfig } from './config';
import { discoverOidcMetadata, verifyOidcJwt } from './discovery';
import { deriveOidcOwnerId, isOidcStoredOwnerId } from './owner-id';
import { verifySessionFromHeaders } from './session-store';

export function rolesForOidcSubject(config: OidcRuntimeConfig, subject: string): string[] {
  const roles: string[] = [];
  if (config.allowCoursePublish) roles.push(OWNER_ROLES.coursePublish);
  if (config.adminSubjects.has(subject)) roles.push(OWNER_ROLES.admin);
  return roles;
}

/**
 * Primary browser session auth method for VexaBoard multi-account OIDC mode.
 * Verifies signed HttpOnly cookie + active non-revoked PostgreSQL session row.
 */
export function createOidcSessionAuthMethod(): OwnerAuthMethod {
  return {
    name: 'vexaboard-oidc-session',
    async authenticate(req: OwnerAuthRequest): Promise<OwnerAuthMethodResult> {
      const outcome = await verifySessionFromHeaders(req.headers);
      if (outcome.status === 'absent') return { status: 'not-applicable' };
      if (outcome.status === 'invalid') {
        return { status: 'invalid', reason: outcome.reason };
      }
      return {
        status: 'authenticated',
        principal: {
          ownerId: outcome.session.ownerId,
          kind: 'user',
          roles: new Set(outcome.session.roles),
          assurance: 'verified',
          channel: 'web',
        },
      };
    },
    describeStoredOwner(ownerId: string) {
      return isOidcStoredOwnerId(ownerId) ? { kind: 'user' } : undefined;
    },
  };
}

/**
 * Optional OIDC Bearer JWT auth method for API/automation clients (enabled when OIDC_BEARER_ENABLED=true).
 * Reads incoming Authorization header ONLY inside lib/server/identity/host/ per identity boundary rules.
 */
export function createOidcBearerAuthMethod(
  configProvider: () => OidcRuntimeConfig = resolveOidcRuntimeConfig,
): OwnerAuthMethod {
  return {
    name: 'vexaboard-oidc-bearer',
    async authenticate(req: OwnerAuthRequest): Promise<OwnerAuthMethodResult> {
      const header = req.headers.get('authorization');
      if (header === null) return { status: 'not-applicable' };

      const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
      if (!match) {
        return { status: 'invalid', reason: 'malformed Authorization header' };
      }

      const config = configProvider();
      const metadata = await discoverOidcMetadata(config);
      try {
        const payload = await verifyOidcJwt(match[1]!, {
          issuer: metadata.issuer,
          audience: config.apiAudience,
          jwksUri: metadata.jwksUri,
        });
        const sub = typeof payload.sub === 'string' ? payload.sub.trim() : '';
        if (!sub) return { status: 'invalid', reason: 'bearer JWT missing sub claim' };
        const ownerId = deriveOidcOwnerId(metadata.issuer, sub);
        return {
          status: 'authenticated',
          principal: {
            ownerId,
            kind: 'user',
            roles: new Set(rolesForOidcSubject(config, sub)),
            assurance: 'verified',
            channel: 'bearer',
          },
        };
      } catch {
        return { status: 'invalid', reason: 'invalid or expired bearer JWT' };
      }
    },
    describeStoredOwner(ownerId: string) {
      return isOidcStoredOwnerId(ownerId) ? { kind: 'user' } : undefined;
    },
  };
}
