import { NextResponse } from 'next/server';
import { getServerPersistenceProvider } from '@/lib/persistence/server-provider';
import { apiSuccess } from '@/lib/server/api-response';
import { resolveServerGenerationCapabilities } from '@/lib/server/generation-capabilities';
import { resolveVexaBoardDeploymentMode } from '@/lib/server/identity/host/config';
import { getParallelSceneConcurrency } from '@/lib/server/provider-config';

export const dynamic = 'force-dynamic';

const version = process.env.npm_package_version || '0.1.0';
const DB_HEALTH_TIMEOUT_MS = 3_000;

async function checkDatabaseReadiness(): Promise<'ok' | 'unconfigured' | 'unreachable'> {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) return 'unconfigured';
  try {
    const { pool } = await getServerPersistenceProvider(databaseUrl);
    await Promise.race([
      pool.query('SELECT 1'),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('DB health probe timed out')), DB_HEALTH_TIMEOUT_MS),
      ),
    ]);
    return 'ok';
  } catch {
    return 'unreachable';
  }
}

export async function GET() {
  const database = await checkDatabaseReadiness();
  let deploymentMode = 'unknown';
  try {
    deploymentMode = resolveVexaBoardDeploymentMode();
  } catch {
    deploymentMode = 'misconfigured';
  }

  if (database === 'unreachable') {
    return NextResponse.json(
      {
        success: false,
        status: 'degraded',
        database,
        deploymentMode,
        version,
      },
      { status: 503, headers: { 'cache-control': 'no-store' } },
    );
  }

  const response = apiSuccess({
    status: 'ok',
    database,
    deploymentMode,
    version,
    accessCodeConfigured: Boolean(process.env.ACCESS_CODE),
    capabilities: await resolveServerGenerationCapabilities(),
    // How many scenes the browser may generate at once (PARALLEL_SCENE_CONCURRENCY).
    generation: { parallelSceneConcurrency: getParallelSceneConcurrency() },
  });
  response.headers.set('cache-control', 'no-store');
  return response;
}
