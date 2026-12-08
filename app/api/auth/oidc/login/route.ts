import { checkAuthIpRateLimit } from '@/lib/server/abuse-controls';
import { startOidcLogin } from '@/lib/server/identity/host/oidc-flow';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const limited = checkAuthIpRateLimit(request);
  if (limited) return limited;
  return startOidcLogin(request);
}
