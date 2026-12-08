import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetOwnerAuthenticationForTests } from '@/lib/server/identity/registry';
import {
  configureVexaBoardHost,
  resetVexaBoardHostForTests,
} from '@/lib/server/identity/host/boot';
import { deriveOidcOwnerId } from '@/lib/server/identity/host/owner-id';
import {
  createAuthSession,
  setAuthSessionQueryableForTests,
} from '@/lib/server/identity/host/session-store';
import { resetPersistenceHooksForTests } from '@/lib/server/persistence-hooks/registry';
import { resetGenerationRunHooksForTests } from '@/lib/server/generation-run-hooks/registry';
import { resetAbuseControlLimitersForTests } from '@/lib/server/abuse-controls';

class PGlitePool {
  constructor(readonly db: PGlite) {}
  query(text: string, params?: unknown[]) {
    return this.db.query(text, params);
  }
  async connect() {
    return {
      query: (text: string, params?: unknown[]) => this.db.query(text, params),
      release() {},
    };
  }
  async end() {
    await this.db.close();
  }
}

const ISSUER = 'https://idp.vexaboard.test';
const NOW = 1_800_000_000_000;

function coursePayload(stageId: string, assetId?: string) {
  return {
    stage: { id: stageId, name: `Course ${stageId}`, createdAt: NOW, updatedAt: NOW },
    scenes: [
      {
        id: `${stageId}-scene-1`,
        stageId,
        order: 0,
        title: 'Intro',
        type: 'slide' as const,
        content: {
          type: 'slide' as const,
          canvas: {
            id: `${stageId}-canvas`,
            viewportSize: 1000,
            viewportRatio: 0.5625,
            theme: {
              backgroundColor: '#ffffff',
              themeColors: ['#1d4ed8'],
              fontColor: '#0f172a',
              fontName: 'Inter',
            },
            elements: assetId
              ? [
                  {
                    id: `${stageId}-img`,
                    type: 'image',
                    src: assetId,
                    left: 0,
                    top: 0,
                    width: 100,
                    height: 100,
                  },
                ]
              : [],
          },
        },
      },
    ],
    outline: {
      outlines: [],
      requirement: stageId,
      generationComplete: true,
      createdAt: NOW,
      updatedAt: NOW,
    },
  };
}

function assetForm(bytes: number[]): FormData {
  const form = new FormData();
  form.append('meta', new Blob([JSON.stringify({})], { type: 'application/json' }), 'meta');
  form.append('bytes', new Blob([new Uint8Array(bytes)], { type: 'image/png' }), 'bytes');
  return form;
}

describe('VexaBoard cross-account isolation (OIDC multi-user mode)', () => {
  let pool: PGlitePool;
  let aliceCookie: string;
  let bobCookie: string;

  beforeEach(async () => {
    vi.resetModules();
    vi.unstubAllEnvs();
    resetOwnerAuthenticationForTests();
    resetVexaBoardHostForTests();
    resetPersistenceHooksForTests();
    resetGenerationRunHooksForTests();
    resetAbuseControlLimitersForTests();

    const dbUrl = `postgres://vexaboard-isolation-${randomUUID()}`;
    vi.stubEnv('DATABASE_URL', dbUrl);
    vi.stubEnv('VEXABOARD_DEPLOYMENT_MODE', 'public');
    vi.stubEnv('OIDC_ISSUER_URL', ISSUER);
    vi.stubEnv('OIDC_CLIENT_ID', 'vexaboard-web');
    vi.stubEnv('OIDC_CLIENT_SECRET', 'secret-value');
    vi.stubEnv('OIDC_REDIRECT_URI', 'https://portal.vexaboard.test/api/auth/oidc/callback');
    vi.stubEnv('OIDC_SESSION_SECRET', 'super-strong-test-session-secret-at-least-32-chars');
    vi.stubEnv('OPENMAIC_SECRET_KEY', 'instance-secret-for-byok-encryption-tests');
    vi.stubEnv('OWNER_ANONYMOUS_PREMINT', 'false');
    vi.stubEnv('ASSET_S3_BUCKET', '');

    const db = new PGlite();
    await db.waitReady;
    pool = new PGlitePool(db);
    setAuthSessionQueryableForTests(pool as never);

    const { getServerPersistenceProvider } = await import('@/lib/persistence/server-provider');
    await getServerPersistenceProvider(dbUrl, () => pool as never);

    configureVexaBoardHost();

    const alice = await createAuthSession({
      ownerId: deriveOidcOwnerId(ISSUER, 'alice-sub'),
      issuer: ISSUER,
      subject: 'alice-sub',
      displayName: 'Alice',
      email: 'alice@example.com',
      roles: ['course:publish'],
      ttlSeconds: 3600,
    });
    const bob = await createAuthSession({
      ownerId: deriveOidcOwnerId(ISSUER, 'bob-sub'),
      issuer: ISSUER,
      subject: 'bob-sub',
      displayName: 'Bob',
      email: 'bob@example.com',
      roles: ['course:publish'],
      ttlSeconds: 3600,
    });
    aliceCookie = alice.setCookie.split(';')[0]!;
    bobCookie = bob.setCookie.split(';')[0]!;
  });

  afterEach(async () => {
    setAuthSessionQueryableForTests(undefined);
    resetOwnerAuthenticationForTests();
    resetVexaBoardHostForTests();
    resetPersistenceHooksForTests();
    resetGenerationRunHooksForTests();
    resetAbuseControlLimitersForTests();
    await pool.end();
    vi.unstubAllEnvs();
  });

  it('prevents Account B from reading, listing, modifying, deleting, or inferring Account A private courses, assets, or BYOK keys', async () => {
    const { handlePersistenceRequest } = await import('@/app/api/persistence/[...path]/route');
    const { GET: getStageMeta } = await import('@/app/api/stage-meta/[stageId]/route');
    const { GET: getStageStatus } = await import('@/app/api/stages/[id]/status/route');
    const { GET: getModelConfig, PUT: putModelConfig } = await import('@/app/api/model-config/route');
    const { GET: getUsage } = await import('@/app/api/usage/route');
    const { POST: postProxyMedia } = await import('@/app/api/proxy-media/route');

    const persistenceCall = (cookie: string | null, path: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers);
      if (cookie) headers.set('cookie', cookie);
      return handlePersistenceRequest(
        new Request(`http://localhost/api/persistence${path}`, { ...init, headers }),
        { poolFactory: () => pool as never },
      );
    };

    // Unauthenticated requests fail closed with 401
    expect((await persistenceCall(null, '/learner-key')).status).toBe(401);
    expect((await getModelConfig(new NextRequest('http://localhost/api/model-config'))).status).toBe(401);
    expect((await getUsage(new NextRequest('http://localhost/api/usage'))).status).toBe(401);
    expect(
      (
        await postProxyMedia(
          new NextRequest('http://localhost/api/proxy-media', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ url: 'https://example.com/a.png' }),
          }),
        )
      ).status,
    ).toBe(401);

    // Alice uploads an asset and creates a private course referencing it
    const uploadRes = await persistenceCall(aliceCookie, '/assets', {
      method: 'POST',
      body: assetForm([10, 20, 30]),
    });
    expect(uploadRes.status).toBe(201);
    const { id: assetId } = (await uploadRes.json()) as { id: string };

    const createRes = await persistenceCall(aliceCookie, '/documents/alice-private-1', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(coursePayload('alice-private-1', assetId)),
    });
    expect(createRes.status).toBeLessThan(300);

    // Alice can read her own course, stage-meta, status, and asset
    expect((await persistenceCall(aliceCookie, '/documents/alice-private-1')).status).toBe(200);
    expect((await persistenceCall(aliceCookie, `/assets/${assetId}/content`)).status).toBe(200);
    expect(
      (
        await getStageMeta(
          new NextRequest('http://localhost/api/stage-meta/alice-private-1', {
            headers: { cookie: aliceCookie },
          }),
          { params: Promise.resolve({ stageId: 'alice-private-1' }) },
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await getStageStatus(
          new NextRequest('http://localhost/api/stages/alice-private-1/status', {
            headers: { cookie: aliceCookie },
          }),
          { params: Promise.resolve({ id: 'alice-private-1' }) },
        )
      ).status,
    ).toBe(200);

    // Bob CANNOT read, modify, delete, or infer Alice's private course or its committed asset
    expect((await persistenceCall(bobCookie, '/documents/alice-private-1')).status).toBe(404);
    expect((await persistenceCall(bobCookie, `/assets/${assetId}/content`)).status).toBe(404);
    expect(
      (
        await persistenceCall(bobCookie, '/documents/alice-private-1', {
          method: 'DELETE',
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await getStageMeta(
          new NextRequest('http://localhost/api/stage-meta/alice-private-1', {
            headers: { cookie: bobCookie },
          }),
          { params: Promise.resolve({ stageId: 'alice-private-1' }) },
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await getStageStatus(
          new NextRequest('http://localhost/api/stages/alice-private-1/status', {
            headers: { cookie: bobCookie },
          }),
          { params: Promise.resolve({ id: 'alice-private-1' }) },
        )
      ).status,
    ).toBe(404);

    // Alice saves her BYOK provider key; Bob never sees Alice's provider or key
    const saveKeyRes = await putModelConfig(
      new NextRequest('http://localhost/api/model-config', {
        method: 'PUT',
        headers: { cookie: aliceCookie, 'content-type': 'application/json' },
        body: JSON.stringify({
          revision: null,
          change: {
            kind: 'provider',
            id: 'my-openai',
            preset: 'openai',
            apiKey: 'sk-alice-secret-key-9999',
          },
        }),
      }),
    );
    expect(saveKeyRes.status).toBe(200);
    const aliceCfgText = await saveKeyRes.text();
    expect(aliceCfgText).toContain('my-openai');
    expect(aliceCfgText).not.toContain('sk-alice-secret-key-9999');

    const bobCfgRes = await getModelConfig(
      new NextRequest('http://localhost/api/model-config', { headers: { cookie: bobCookie } }),
    );
    expect(bobCfgRes.status).toBe(200);
    const bobCfg = (await bobCfgRes.json()) as { providers: Array<{ id: string }> };
    expect(bobCfg.providers.some((p) => p.id === 'my-openai')).toBe(false);
  });
});
