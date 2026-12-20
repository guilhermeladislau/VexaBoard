import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deploymentConfig, setDeploymentConfigForTests } from '@/lib/server/model-config/runtime';
import type { DeploymentLayer } from '@/lib/server/model-config/deployment-layer';

describe('deploymentConfig mtime hot-reload', () => {
  let dir: string;
  let configPath: string;

  beforeEach(() => {
    setDeploymentConfigForTests();
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'openmaic-hot-reload-'));
    configPath = path.join(dir, 'openmaic.yml');
    fs.writeFileSync(
      configPath,
      [
        'providers:',
        '  mock:',
        '    preset: openai',
        '    apiKey: sk-test',
        'slots:',
        '  llm: mock:gpt-4.1',
      ].join('\n'),
    );
    const t0 = new Date(Date.now() - 10_000);
    fs.utimesSync(configPath, t0, t0);
    vi.stubEnv('OPENMAIC_CONFIG', configPath);
  });

  afterEach(() => {
    setDeploymentConfigForTests();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('reloads openmaic.yml when file mtime advances and keeps previous config on transient syntax errors', () => {
    const first = deploymentConfig();
    expect(first.layer?.config.slots?.llm).toBe('mock:gpt-4.1');
    const rawGlobal = (globalThis as Record<symbol, unknown>)[
      Symbol.for('openmaic.model-config.deployment')
    ] as { layer?: { config?: { slots?: { llm?: unknown } } } };
    expect(rawGlobal?.layer?.config?.slots?.llm).toBe('mock:gpt-4.1');

    fs.writeFileSync(
      configPath,
      [
        'providers:',
        '  mock:',
        '    preset: openai',
        '    apiKey: sk-test',
        'slots:',
        '  llm: mock:gpt-5-mini',
      ].join('\n'),
    );
    const t1 = new Date(Date.now() - 5_000);
    fs.utimesSync(configPath, t1, t1);

    const reloaded = deploymentConfig();
    expect(reloaded.layer?.config.slots?.llm).toBe('mock:gpt-5-mini');

    // Invalid edit mid-save falls back to previous valid deployment layer.
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    fs.writeFileSync(configPath, 'slots:\n  llm: ghost:model\n');
    const t2 = new Date();
    fs.utimesSync(configPath, t2, t2);

    const kept = deploymentConfig();
    expect(kept.layer?.config.slots?.llm).toBe('mock:gpt-5-mini');
  });

  it('keeps setDeploymentConfigForTests pinned regardless of disk changes', () => {
    const pinned: DeploymentLayer = {
      layer: { source: 'deployment', config: { slots: { llm: 'pinned:model' } } },
      legacy: false,
      notices: [],
    };
    setDeploymentConfigForTests(pinned);
    expect(deploymentConfig()).toBe(pinned);

    const tNext = new Date();
    fs.utimesSync(configPath, tNext, tNext);
    expect(deploymentConfig()).toBe(pinned);
  });
});
