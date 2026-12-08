import { NextResponse } from 'next/server';
import { readAuthSessionSummary } from '@/lib/server/identity/host/oidc-flow';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const summary = await readAuthSessionSummary(request.headers);
  return NextResponse.json(summary, {
    status: 200,
    headers: { 'cache-control': 'private, no-store' },
  });
}
