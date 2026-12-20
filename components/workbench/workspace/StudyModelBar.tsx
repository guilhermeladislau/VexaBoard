'use client';

import { KeyRound, SlidersHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import { useI18n } from '@/lib/hooks/use-i18n';
import { cn } from '@/lib/utils/cn';
import {
  findSlot,
  modelSettingsClient,
  type ModelSettingsChange,
} from '@/lib/model-settings/client';
import {
  courseGenerationUsable,
  effectiveTarget,
  modelCapabilities,
} from '@/lib/model-settings/capabilities';
import { assignmentRefs, modelChange, modelRef, providerLabel } from '@/lib/model-settings/edit';
import { slotThinking, thinkingChange } from '@/lib/model-settings/services';
import { canChangeDefaultModel } from '@/lib/model-settings/shape';
import { useModelSettingsView } from '@/lib/model-settings/use-model-settings';
import { ModelPicker } from '@/components/settings/model-picker';
import { useLLMPickerGroups } from '@/components/settings/use-llm-picker-groups';
import { requestSettingsSection } from '@/lib/workbench/settings-intent';

/**
 * Direct model selection and API-key controls for the Study Desk and active
 * study sessions. Reads and mutates the server's `/api/model-config` view
 * through the same primitives as `GenerationToolbar`.
 */
export function StudyModelBar({
  variant = 'desk',
  onOpenSettings,
}: {
  readonly variant?: 'desk' | 'compact';
  readonly onOpenSettings?: () => void;
}) {
  const { t } = useI18n();
  const view = useModelSettingsView();
  const llmSlot = view ? findSlot(view, 'llm') : undefined;
  const llm = effectiveTarget(view, 'llm');
  const providerId = llm?.providerId ?? '';
  const modelId = llm?.modelId ?? '';
  const llmPickerGroups = useLLMPickerGroups(view);
  const currentProviderName = view && providerId ? providerLabel(view, providerId) : providerId;
  const hasModels = llmPickerGroups.some((group) => group.models.length > 0);
  const llmEditable = !!view && canChangeDefaultModel(view) && hasModels;
  const activeProviderCount = view ? view.providers.length : 0;
  const ready = view ? courseGenerationUsable(modelCapabilities(view)) : false;

  const applyChange = async (change: ModelSettingsChange | undefined) => {
    if (!change) return;
    const result = await modelSettingsClient.apply(change);
    if (!result.ok) {
      toast.error(t('toolbar.modelChangeFailed', { message: result.message }));
    }
  };

  const selectModel = (pid: string, mid: string) =>
    llmSlot && applyChange(modelChange(llmSlot, modelRef(pid, mid)));

  const openApiKeys = () => {
    requestSettingsSection('model-services');
    onOpenSettings?.();
  };

  const openCourseModels = () => {
    requestSettingsSection('course-models');
    onOpenSettings?.();
  };

  const isCompact = variant === 'compact';

  return (
    <div
      data-testid={isCompact ? 'study-model-bar-compact' : 'study-model-bar'}
      className={cn(
        'flex flex-wrap items-center',
        isCompact ? 'gap-1.5' : 'gap-2',
      )}
    >
      {llmEditable ? (
        <div className="flex items-center gap-1.5">
          {!isCompact ? (
            <span className="hidden text-xs font-medium text-[color:var(--ws-ink-mute)] sm:inline">
              {t('workspace.studyDesk.activeModelLabel')}
            </span>
          ) : null}
          <ModelPicker
            note={t('toolbar.defaultModelNote')}
            groups={llmPickerGroups}
            value={providerId && modelId ? { providerId, modelId } : null}
            onSelect={(pid, mid) => void selectModel(pid, mid)}
            thinkingConfig={slotThinking(llmSlot)}
            onThinkingChange={
              llmSlot && assignmentRefs(llmSlot.assignment).model
                ? (config) => void applyChange(thinkingChange(llmSlot, config))
                : undefined
            }
            placeholder={t('toolbar.pickModel')}
            ariaLabel={llm ? `${currentProviderName} / ${modelId}` : t('toolbar.pickModel')}
            className={cn(
              'w-auto gap-1.5 rounded-lg border border-border bg-card text-xs font-medium text-foreground shadow-2xs transition-colors hover:border-[var(--ws-accent-thread)]',
              isCompact ? 'h-7 max-w-[180px] px-2' : 'h-8 max-w-[260px] px-2.5',
            )}
            t={t}
          />
        </div>
      ) : view && !ready && onOpenSettings ? (
        <button
          type="button"
          data-testid="study-setup-provider"
          onClick={openApiKeys}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 font-medium text-amber-900 transition-colors hover:bg-amber-100 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200 dark:hover:bg-amber-950/70',
            isCompact ? 'h-7 px-2 text-[11.5px]' : 'h-8 px-3 text-xs',
          )}
        >
          <KeyRound className="size-3.5 shrink-0" aria-hidden="true" />
          <span>{t('workspace.studyDesk.apiKeysSetup')}</span>
        </button>
      ) : null}

      {onOpenSettings ? (
        <button
          type="button"
          data-testid="study-open-api-keys"
          onClick={openApiKeys}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg border border-border bg-card font-medium text-foreground shadow-2xs transition-colors hover:border-[var(--ws-accent-thread)] hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            isCompact ? 'h-7 px-2 text-[11.5px]' : 'h-8 px-3 text-xs',
          )}
        >
          <span
            className={cn(
              'size-1.5 shrink-0 rounded-full',
              activeProviderCount > 0 ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-amber-500',
            )}
            aria-hidden="true"
          />
          <KeyRound className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span>{t('workspace.studyDesk.apiKeysButton')}</span>
          {!isCompact && activeProviderCount > 0 ? (
            <span className="hidden rounded bg-muted px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-muted-foreground sm:inline">
              {activeProviderCount}
            </span>
          ) : null}
        </button>
      ) : null}

      {!isCompact && onOpenSettings ? (
        <button
          type="button"
          data-testid="study-open-course-models"
          onClick={openCourseModels}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-muted-foreground shadow-2xs transition-colors hover:border-[var(--ws-accent-thread)] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <SlidersHorizontal className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">{t('workspace.studyDesk.stageModelsButton')}</span>
        </button>
      ) : null}
    </div>
  );
}
