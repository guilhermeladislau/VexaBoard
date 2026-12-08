import { logoutOidcSession } from '@/lib/server/identity/host/oidc-flow';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return logoutOidcSession(request);
}
