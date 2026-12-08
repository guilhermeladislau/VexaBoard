import { createHash } from 'node:crypto';

const OIDC_OWNER_ID_PATTERN = /^oidc:[0-9a-f]{48}$/;

/**
 * Derive a stable, non-reassignable, opaque owner ID from an OIDC `(issuer, sub)` pair.
 * Never derives from mutable claims such as `email` or `preferred_username`.
 */
export function deriveOidcOwnerId(issuer: string, subject: string): string {
  const normalizedIssuer = issuer.trim().replace(/\/+$/, '');
  const normalizedSub = subject.trim();
  if (!normalizedIssuer || !normalizedSub) {
    throw new Error('OIDC owner ID requires non-empty issuer and sub claims');
  }
  const digest = createHash('sha256')
    .update(`${normalizedIssuer}\u0000${normalizedSub}`, 'utf8')
    .digest('hex')
    .slice(0, 48);
  return `oidc:${digest}`;
}

export function isOidcStoredOwnerId(ownerId: string): boolean {
  return OIDC_OWNER_ID_PATTERN.test(ownerId);
}
