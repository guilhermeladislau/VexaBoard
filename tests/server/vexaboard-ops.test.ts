import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createLogger } from '@/lib/logger';
import { resetOwnerAuthenticationForTests } from '@/lib/server/identity/registry';
import {
  configureVexaBoardHost,
  resetVexaBoardHostForTests,
} from '@/lib/server/identity/host/boot';
import { setDeploymentConfigForTests } from '@/lib/server/model-config/runtime';
import { resetPersistenceHooksForTests } from '@/lib/server/persistence-hooks/registry';
import { resetGenerationRunHooksForTests } from '@/lib/server/generation-run-hooks/registry';

describe('VexaBoard operational guardrails', () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    resetOwnerAuthenticationForTests();
    resetVexaBoardHostForTests();
    resetPersistenceHooksForTests();
    resetGenerationRunHooksForTests();
    setDeploymentConfigForTests(undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    resetOwnerAuthenticationForTests();
    resetVexaBoardHostForTests();
    resetPersistenceHooksForTests();
    resetGenerationRunHooksForTests();
    setDeploymentConfigForTests(undefined);
  });

  it('redacts bearer tokens, API keys, client secrets, and session cookies in logs', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const log = createLogger('OpsTest');
    log.info(
      'Authorization: Bearer sk-live-secret-1234567890 apiKey="sk-99999999" client_secret=mysecretvalue Cookie: vexaboard_session=eyJhbGciOiJIUzI1NiJ9.payload.sig',
    );
    expect(spy).toHaveBeenCalledTimes(1);
    const logged = String(spy.mock.calls[0]?.[0] ?? '');
    expect(logged).not.toContain('sk-live-secret-1234567890');
    expect(logged).not.toContain('sk-99999999');
    expect(logged).not.toContain('mysecretvalue');
    expect(logged).not.toContain('eyJhbGciOiJIUzI1NiJ9.payload.sig');
    expect(logged).toContain('[REDACTED]');
  });

  it('refuses operator-funded provider keys in public BYOK mode unless explicitly opted in', () => {
    setDeploymentConfigForTests({
      layer: {
        source: 'deployment',
        config: {
          providers: {
            openai: { preset: 'openai', apiKey: 'sk-operator-paid-key' },
          },
        },
      },
      legacy: false,
      notices: [],
    });

    const basePublicEnv = {
      VEXABOARD_DEPLOYMENT_MODE: 'public',
      OIDC_ISSUER_URL: 'https://idp.vexaboard.test',
      OIDC_CLIENT_ID: 'vexaboard-web',
      OIDC_CLIENT_SECRET: 'client-secret',
      OIDC_REDIRECT_URI: 'https://portal.vexaboard.test/api/auth/oidc/callback',
      OWNER_ANONYMOUS_PREMINT: 'false',
    };

    expect(() => configureVexaBoardHost(basePublicEnv)).toThrow(
      /VEXABOARD_ALLOW_OPERATOR_KEYS_IN_PUBLIC/,
    );

    expect(
      configureVexaBoardHost({
        ...basePublicEnv,
        VEXABOARD_ALLOW_OPERATOR_KEYS_IN_PUBLIC: 'true',
      }),
    ).toBe('public');
  });

  it('reports /api/health as 200 ok when DB is unconfigured in unit tests', async () => {
    vi.stubEnv('DATABASE_URL', '');
    const { GET } = await import('@/app/api/health/route');
    const res = await GET();
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; database: string };
    expect(body.status).toBe('ok');
    expect(body.database).toBe('unconfigured');
  });
});
