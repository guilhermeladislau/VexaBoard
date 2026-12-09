import { describe, expect, it, vi } from 'vitest';
import { parseRunInput } from '@/lib/server/generation/run/input';
import type { ModelConfigLayer, SlotResolution } from '@/lib/server/model-config/resolve-slot';

const state = vi.hoisted(() => ({
  lookup: undefined as SlotResolution | undefined,
  target: undefined as unknown,
}));

vi.mock('@/lib/server/model-config/runtime', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/server/model-config/runtime')>()),
  lookupStage: vi.fn(async () => state.lookup),
  savedProviderTarget: vi.fn(async () => state.target),
}));

const { lookupFromLayers, SlotDisabledError } = await import('@/lib/server/model-config/runtime');
const { resolveStageModelOverride } = await import('@/lib/server/model-config/llm');

const layer = (source: ModelConfigLayer['source'], config: ModelConfigLayer['config']) => ({
  source,
  config,
});

describe('parseRunInput model override', () => {
  it('accepts a valid per-lesson model override', () => {
    const parsed = parseRunInput({
      requirement: 'Explain photosynthesis',
      modelOverride: {
        providerId: 'openai',
        modelId: 'gpt-4o-mini',
        thinking: { enabled: true, effort: 'medium' },
      },
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.modelOverride).toEqual({
        providerId: 'openai',
        modelId: 'gpt-4o-mini',
        thinking: { enabled: true, effort: 'medium' },
      });
    }
  });

  it('rejects malformed model overrides', () => {
    const parsed = parseRunInput({
      requirement: 'Explain photosynthesis',
      modelOverride: { providerId: 'bad provider!', modelId: '' },
    });
    expect(parsed.ok).toBe(false);
  });
});

describe('resolveStageModelOverride', () => {
  it('uses the per-lesson override when the slot is unlocked', async () => {
    state.lookup = lookupFromLayers('course.content.slide', {
      deployment: null,
      workspace: layer('workspace', {
        providers: {
          ds: { preset: 'deepseek', apiKey: 'sk-ds' },
          oai: { preset: 'openai', apiKey: 'sk-oai' },
        },
        slots: {
          'course.content': { model: 'ds:deepseek-v4-pro' },
        },
      }),
    });
    state.target = {
      providerId: 'oai',
      providerSource: 'workspace',
      presetId: 'openai',
      registryId: 'openai',
      apiKey: 'sk-oai',
      modelId: 'gpt-4o-mini',
    };

    const resolved = await resolveStageModelOverride({
      stage: 'scene-content:slide',
      workspaceId: 'user:1',
      model: { providerId: 'oai', modelId: 'gpt-4o-mini', thinking: { enabled: false } },
    });
    expect(resolved.providerId).toBe('openai');
    expect(resolved.modelId).toBe('gpt-4o-mini');
    expect(resolved.thinkingConfig).toEqual({ enabled: false });
  });

  it('keeps admin-locked slots over the override', async () => {
    state.lookup = lookupFromLayers('course.outline', {
      deployment: layer('deployment', {
        providers: { openai: { preset: 'openai', apiKey: 'sk-op' } },
        slots: { llm: 'openai:gpt-5.6' },
        lock: ['llm'],
      }),
      workspace: null,
    });
    const resolved = await resolveStageModelOverride({
      stage: 'scene-outlines-stream',
      workspaceId: 'user:1',
      model: { providerId: 'other', modelId: 'other-model' },
    });
    expect(resolved.providerId).toBe('openai');
    expect(resolved.modelId).toBe('gpt-5.6');
  });

  it('still refuses disabled slots', async () => {
    state.lookup = lookupFromLayers('course.actions', {
      deployment: layer('deployment', { slots: { llm: null } }),
      workspace: null,
    });
    await expect(
      resolveStageModelOverride({
        stage: 'scene-actions',
        workspaceId: null,
        model: { providerId: 'oai', modelId: 'gpt-4o-mini' },
      }),
    ).rejects.toBeInstanceOf(SlotDisabledError);
  });
});
