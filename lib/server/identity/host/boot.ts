import 'server-only';
import { createLogger } from '@/lib/logger';
import {
  checkOwnerUploadRateLimit,
  resolveMaxAssetUploadBytes,
  resolveMaxCoursesPerOwner,
  resolveMaxDailyRunsPerOwner,
} from '@/lib/server/abuse-controls';
import { InvalidBootConfigurationError as BootConfigurationError } from '@/lib/server/boot-configuration-error';
import { configureGenerationRunHooks } from '@/lib/server/generation-run-hooks';
import { configureOwnerAuthentication } from '@/lib/server/identity';
import { deploymentConfig } from '@/lib/server/model-config/runtime';
import { configurePersistenceHooks } from '@/lib/server/persistence-hooks';
import { inspectInstanceSecret } from '@/lib/server/secret-box';
import { withUsageOwner } from '@/lib/server/usage-owner-context';
import {
  resolveOidcRuntimeConfig,
  resolveVexaBoardDeploymentMode,
  type VexaBoardDeploymentMode,
} from './config';
import { createOidcBearerAuthMethod, createOidcSessionAuthMethod } from './methods';

const log = createLogger('VexaBoardHost');

const BOOT_STATE_KEY = Symbol.for('vexaboard.host.configured');
const globalBoot = globalThis as typeof globalThis & { [BOOT_STATE_KEY]?: boolean };

function hasOperatorFundedProviders(): boolean {
  const deployment = deploymentConfig();
  if (!deployment.layer) return false;
  const providers = deployment.layer.config.providers ?? {};
  return Object.values(providers).some(
    (provider) => Boolean(provider.apiKey?.trim()) || Boolean(provider.credentials),
  );
}

/**
 * Validate Phase 3 BYOK guardrails in public multi-account mode:
 * prevent accidental operator-subsidized LLM/media spend without explicit opt-in.
 */
function assertPublicByokGuardrails(
  mode: VexaBoardDeploymentMode,
  env: Readonly<Record<string, string | undefined>> = process.env,
): void {
  if (mode !== 'public') return;
  const allowOperatorKeys = env.VEXABOARD_ALLOW_OPERATOR_KEYS_IN_PUBLIC?.trim().toLowerCase();
  const explicitlyAllowed = allowOperatorKeys === 'true' || allowOperatorKeys === '1';
  if (explicitlyAllowed) return;

  const deployment = deploymentConfig();
  if (deployment.layer?.config.allowUserKeys === false) {
    throw new BootConfigurationError(
      'Public multi-account mode uses bring-your-own-key (BYOK) by default and cannot run with allowUserKeys: false ' +
        'unless VEXABOARD_ALLOW_OPERATOR_KEYS_IN_PUBLIC=true is explicitly set alongside spend quotas.',
    );
  }
  if (hasOperatorFundedProviders()) {
    throw new BootConfigurationError(
      'Operator-configured provider credentials were detected in public multi-account mode. ' +
        'VexaBoard uses BYOK in public deployments so accounts supply their own provider keys. ' +
        'Remove operator provider keys from .env / openmaic.yml, or set VEXABOARD_ALLOW_OPERATOR_KEYS_IN_PUBLIC=true ' +
        'only after configuring per-account quotas and billing controls.',
    );
  }
}

/**
 * Validate public production secret durability and billable render queue limits.
 */
function assertPublicOperationalGuardrails(
  mode: VexaBoardDeploymentMode,
  env: Readonly<Record<string, string | undefined>> = process.env,
): void {
  if (mode !== 'public') return;

  if (env.NODE_ENV === 'production') {
    const secretState = inspectInstanceSecret(env);
    const hasSessionSecret = Boolean(env.OIDC_SESSION_SECRET?.trim());
    if (!secretState.configured && !secretState.fileExists && !secretState.dataDirWritable && !hasSessionSecret) {
      throw new BootConfigurationError(
        'Public production mode requires a durable OPENMAIC_SECRET_KEY (or writable data/ directory) to protect saved BYOK keys and OIDC sessions.',
      );
    }
  }

  const renderUrl = env.RENDER_SERVICE_URL?.trim();
  const durableQueue = env.RENDER_DURABLE_QUEUE?.trim().toLowerCase();
  if (renderUrl && (durableQueue === 'true' || durableQueue === '1')) {
    const rawLimit = env.RENDER_QUEUE_MAX_JOBS_PER_OWNER?.trim();
    const parsedLimit = rawLimit ? Number(rawLimit) : 0;
    if (!Number.isSafeInteger(parsedLimit) || parsedLimit < 1) {
      throw new BootConfigurationError(
        'Public mode with RENDER_SERVICE_URL and RENDER_DURABLE_QUEUE=true requires RENDER_QUEUE_MAX_JOBS_PER_OWNER >= 1.',
      );
    }
  }
}

function registerHostHooks(isPublicMode: boolean): void {
  const maxCourses = resolveMaxCoursesPerOwner(isPublicMode);
  const maxAssetBytes = resolveMaxAssetUploadBytes();
  const maxDailyRuns = resolveMaxDailyRunsPerOwner(isPublicMode);

  configurePersistenceHooks({
    name: 'vexaboard-host',
    authorizeCreate:
      maxCourses > 0
        ? async (tx, actor) => {
            const res = await tx.query<{ count: string } & Record<string, unknown>>(
              `SELECT COUNT(*)::text AS count
                 FROM stage_meta
                WHERE owner_id = $1 AND deleted_at IS NULL`,
              [actor.ownerId],
            );
            const current = Number(res.rows[0]?.count ?? 0);
            if (current >= maxCourses) {
              return {
                allow: false,
                message: `Maximum course limit (${maxCourses}) reached for this account.`,
              };
            }
            return { allow: true };
          }
        : undefined,
    beforeAssetAllocate: async (principal, req) => {
      const rateLimited = checkOwnerUploadRateLimit(principal.ownerId);
      if (rateLimited) return rateLimited;
      if (maxAssetBytes > 0) {
        const contentLength = Number(req.headers.get('content-length') ?? '');
        if (Number.isFinite(contentLength) && contentLength > maxAssetBytes) {
          return Response.json(
            {
              error: {
                code: 'ASSET_TOO_LARGE',
                message: `Upload exceeds maximum allowed size (${maxAssetBytes} bytes).`,
              },
            },
            { status: 413 },
          );
        }
      }
      return undefined;
    },
  });

  configureGenerationRunHooks({
    name: 'vexaboard-host',
    authorizeStart:
      maxDailyRuns > 0
        ? async ({ tx, ownerId }) => {
            const res = await tx.query<{ count: string } & Record<string, unknown>>(
              `SELECT COUNT(*)::text AS count
                 FROM generation_runs
                WHERE owner_id = $1
                  AND created_at >= now() - interval '24 hours'`,
              [ownerId],
            );
            const count = Number(res.rows[0]?.count ?? 0);
            if (count >= maxDailyRuns) {
              return {
                allow: false,
                status: 429,
                code: 'DAILY_RUN_LIMIT',
                message: `Daily classroom generation limit (${maxDailyRuns}) reached for this account.`,
                headers: { 'retry-after': '3600' },
              };
            }
            return { allow: true };
          }
        : undefined,
    wrapExecution: async (context, execute) => withUsageOwner(context.currentOwnerId, execute),
  });
}

/**
 * Configure VexaBoard host authentication, BYOK guardrails, and persistence/generation hooks.
 * Called once from instrumentation.ts before validateOwnerIdentityConfiguration().
 */
export function configureVexaBoardHost(
  env: Readonly<Record<string, string | undefined>> = process.env,
): VexaBoardDeploymentMode {
  const mode = resolveVexaBoardDeploymentMode(env);

  if (mode === 'public') {
    const oidc = resolveOidcRuntimeConfig(env);
    assertPublicByokGuardrails(mode, env);
    assertPublicOperationalGuardrails(mode, env);

    if (!globalBoot[BOOT_STATE_KEY]) {
      const methods = [
        createOidcSessionAuthMethod(),
        ...(oidc.bearerEnabled ? [createOidcBearerAuthMethod(() => oidc)] : []),
      ];
      configureOwnerAuthentication({
        methods,
        anonymousFallback: false,
      });
      registerHostHooks(true);
      globalBoot[BOOT_STATE_KEY] = true;
      log.info(
        `Configured VexaBoard public multi-account mode (OIDC issuer=${oidc.issuerUrl}, bearer=${oidc.bearerEnabled}).`,
      );
    }
  } else if (
    !globalBoot[BOOT_STATE_KEY] &&
    (Boolean(env.VEXABOARD_MAX_COURSES_PER_OWNER?.trim()) ||
      Boolean(env.VEXABOARD_MAX_DAILY_RUNS_PER_OWNER?.trim()))
  ) {
    registerHostHooks(false);
    globalBoot[BOOT_STATE_KEY] = true;
  }

  return mode;
}

export function resetVexaBoardHostForTests(): void {
  delete globalBoot[BOOT_STATE_KEY];
}
