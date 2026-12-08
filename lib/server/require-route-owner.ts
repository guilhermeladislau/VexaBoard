import 'server-only';
import { checkOwnerAiRateLimit } from '@/lib/server/abuse-controls';
import type { OwnerAuthRequest, OwnerPrincipal } from '@/lib/server/identity/types';
import { authenticateRequestOwner } from '@/lib/server/identity/with-owner';
import { withUsageOwner } from '@/lib/server/usage-owner-context';

/**
 * Resolve and enforce request owner authentication + optional per-owner AI rate limit
 * before executing a stateless route handler. Missing, invalid, expired, or revoked
 * credentials fail closed with 401 INVALID_CREDENTIAL.
 */
export async function withProtectedRouteOwner(
  request: OwnerAuthRequest,
  handler: (principal: OwnerPrincipal, responseHeaders: Headers) => Promise<Response>,
  options: { readonly rateLimit?: boolean } = {},
): Promise<Response> {
  const auth = await authenticateRequestOwner(request);
  if (!auth.ok) return auth.response;

  const { principal, responseHeaders } = auth;
  if (options.rateLimit) {
    const limited = checkOwnerAiRateLimit(principal.ownerId);
    if (limited) {
      for (const [k, v] of responseHeaders.entries()) limited.headers.append(k, v);
      return limited;
    }
  }

  const response = await withUsageOwner(principal.ownerId, () =>
    handler(principal, responseHeaders),
  );
  for (const [k, v] of responseHeaders.entries()) response.headers.append(k, v);
  return response;
}
