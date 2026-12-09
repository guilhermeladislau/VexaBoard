/**
 * Per-session language model overrides chosen in the Workbench/Pro composer.
 * Stored in an app-owned table with `ON DELETE CASCADE` to `agent_sessions`
 * so existing deployed databases upgrade automatically without touching
 * `@openmaic/storage`.
 */
import type { Pool } from 'pg';
import { getServerPersistenceProvider } from '@/lib/persistence/server-provider';
import type { RunModelOverride } from '@/lib/server/generation/run/types';

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS agent_session_model_overrides (
  session_id TEXT PRIMARY KEY REFERENCES agent_sessions(id) ON DELETE CASCADE,
  model JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
`;

const ensuredPools = new WeakSet<Pool>();

async function getPool(): Promise<Pool | null> {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) return null;
  const { pool } = await getServerPersistenceProvider(databaseUrl);
  if (!ensuredPools.has(pool)) {
    await pool.query(SCHEMA_SQL);
    ensuredPools.add(pool);
  }
  return pool;
}

export async function saveSessionModelOverride(
  sessionId: string,
  model: RunModelOverride,
): Promise<void> {
  const pool = await getPool();
  if (!pool) return;
  await pool.query(
    `INSERT INTO agent_session_model_overrides (session_id, model)
     VALUES ($1, $2::jsonb)
     ON CONFLICT (session_id) DO UPDATE SET model = EXCLUDED.model`,
    [sessionId, JSON.stringify(model)],
  );
}

export async function readSessionModelOverride(
  sessionId: string,
): Promise<RunModelOverride | undefined> {
  const pool = await getPool();
  if (!pool) return undefined;
  const { rows } = await pool.query<{ model: RunModelOverride }>(
    `SELECT model FROM agent_session_model_overrides WHERE session_id = $1`,
    [sessionId],
  );
  return rows[0]?.model;
}
