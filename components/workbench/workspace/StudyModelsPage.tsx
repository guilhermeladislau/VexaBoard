'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useI18n } from '@/lib/hooks/use-i18n';
import { cn } from '@/lib/utils/cn';
import {
  findSlot,
  modelSettingsClient,
  type ModelSettingsChange,
} from '@/lib/model-settings/client';
import { effectiveTarget, modelCapabilities } from '@/lib/model-settings/capabilities';
import { modelChange, modelRef, providerLabel } from '@/lib/model-settings/edit';
import { canChangeDefaultModel, settingsSections } from '@/lib/model-settings/shape';
import { useModelSettingsView } from '@/lib/model-settings/use-model-settings';
import { ModelPicker } from '@/components/settings/model-picker';
import { useLLMPickerGroups } from '@/components/settings/use-llm-picker-groups';
import { ServerSettingsGate } from '@/components/settings/server-settings';
import {
  ModelServicesPanel,
  SERVICE_TABS,
  TAB_CAPABILITY,
  type ServiceTab,
} from '@/components/settings/model-services';
import { CourseModelMap } from '@/components/settings/models';
import { TokenPlanSettings } from '@/components/settings/token-plan-settings';
import { consumeRequestedSettingsSection } from '@/lib/workbench/settings-intent';

type ModelsTab = 'providers' | 'stages' | 'plans';

/**
 * Full-page borderless workspace view (`/workspace?view=models`) for managing
 * provider API keys, default lesson model, per-stage model routing, and
 * connected plans directly on the unified study paper surface.
 */
export function StudyModelsPage() {
  const { t } = useI18n();
  const modelView = useModelSettingsView();
  const sections = modelView ? settingsSections(modelView) : null;
  const serviceTabs = sections
    ? SERVICE_TABS.filter((tab) => sections.modelServices.includes(TAB_CAPABILITY[tab]))
    : SERVICE_TABS;
  const hasProvidersTab = serviceTabs.length > 0;
  const hasPlansTab = !sections || sections.tokenPlan;

  const [requestedTab, setActiveTab] = useState<ModelsTab>('providers');
  const [requestedServiceTab, setServiceTab] = useState<ServiceTab>('providers');
  const [regionSlot, setRegionSlot] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    const requested = consumeRequestedSettingsSection();
    if (!requested) return;
    if (requested === 'course-models') {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- honour one-shot navigation intent on mount
      setActiveTab('stages');
    } else if (requested === 'token-plan') {
      setActiveTab('plans');
    } else if (SERVICE_TABS.includes(requested as ServiceTab)) {
      setServiceTab(requested as ServiceTab);
      setActiveTab('providers');
    } else if (requested === 'model-services') {
      setActiveTab('providers');
    }
  }, []);

  const tabs: { id: ModelsTab; label: string; enabled: boolean }[] = [
    {
      id: 'providers',
      label: t('workspace.studyHub.tabProviders'),
      enabled: hasProvidersTab,
    },
    {
      id: 'stages',
      label: t('workspace.studyHub.tabStages'),
      enabled: true,
    },
    {
      id: 'plans',
      label: t('workspace.studyHub.tabPlans'),
      enabled: hasPlansTab,
    },
  ];

  const enabledTabs = tabs.filter((tab) => tab.enabled);
  const activeTab: ModelsTab = enabledTabs.some((tab) => tab.id === requestedTab)
    ? requestedTab
    : (enabledTabs[0]?.id ?? 'stages');
  const serviceTab = serviceTabs.includes(requestedServiceTab)
    ? requestedServiceTab
    : (serviceTabs[0] ?? 'providers');

  const llmSlot = modelView ? findSlot(modelView, 'llm') : undefined;
  const llm = effectiveTarget(modelView, 'llm');
  const providerId = llm?.providerId ?? '';
  const modelId = llm?.modelId ?? '';
  const llmPickerGroups = useLLMPickerGroups(modelView, t);
  const currentProviderName =
    modelView && providerId ? providerLabel(modelView, providerId, t) : providerId;
  const hasModels = llmPickerGroups.some((group) => group.models.length > 0);
  const llmEditable = !!modelView && canChangeDefaultModel(modelView) && hasModels;
  const caps = modelView ? modelCapabilities(modelView) : null;

  const applyChange = async (change: ModelSettingsChange | undefined) => {
    if (!change) return;
    const result = await modelSettingsClient.apply(change);
    if (!result.ok) {
      toast.error(t('toolbar.modelChangeFailed', { message: result.message }));
    }
  };

  const selectModel = (pid: string, mid: string) =>
    llmSlot && applyChange(modelChange(llmSlot, modelRef(pid, mid)));

  const activeCapabilities = [
    caps?.llm ? t('workspace.studyHub.capText') : null,
    caps?.tts ? t('workspace.studyHub.capAudio') : null,
    caps?.image ? t('workspace.studyHub.capImage') : null,
    caps?.document ? t('workspace.studyHub.capPdf') : null,
    caps?.webSearch ? t('workspace.studyHub.capWeb') : null,
  ].filter((label): label is string => label !== null);

  return (
    <div
      data-testid="study-models-page"
      className="mx-auto flex min-h-full w-full max-w-[1160px] flex-1 flex-col px-6 pb-16 sm:px-10"
    >
      <header className="ws-app-topbar">
        <div className="min-w-0">
          <h1 className="text-[23px] font-bold tracking-[-0.022em] text-[color:var(--ws-ink)]">
            {t('workspace.studyHub.modelsPageTitle')}
          </h1>
          <p className="mt-1 text-[13.5px] text-[color:var(--ws-ink-mute)]">
            {t('workspace.studyHub.modelsPageSubtitle')}
          </p>
        </div>
        {activeTab === 'plans' ? <div ref={setRegionSlot} className="shrink-0" /> : null}
      </header>

      {/* Borderless default lesson model row */}
      <section className="flex flex-col gap-3 border-b border-[color:var(--ws-line)] py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[14px] font-semibold text-[color:var(--ws-ink)]">
            {t('workspace.studyHub.defaultModelRow')}
          </span>
          {llmEditable ? (
            <ModelPicker
              hideThinkingBadge
              size="md"
              note={t('toolbar.defaultModelNote')}
              groups={llmPickerGroups}
              value={providerId && modelId ? { providerId, modelId } : null}
              onSelect={(pid, mid) => void selectModel(pid, mid)}
              placeholder={t('toolbar.pickModel')}
              ariaLabel={llm ? `${currentProviderName} / ${modelId}` : t('toolbar.pickModel')}
              className="w-auto max-w-[300px] text-[13.5px] font-medium text-[color:var(--ws-ink)]"
              t={t}
            />
          ) : (
            <span className="text-[14px] text-[color:var(--ws-ink-mute)]">
              {llm
                ? `${currentProviderName} / ${modelId}`
                : t('workspace.studyHub.activeEngineUnset')}
            </span>
          )}
        </div>

        <p
          aria-label={t('workspace.studyHub.capabilitiesHeading')}
          className="text-[13px] text-[color:var(--ws-ink-mute)]"
        >
          <span className="font-medium text-[color:var(--ws-ink-soft)]">
            {t('workspace.studyHub.capabilitiesHeading')}:
          </span>{' '}
          {activeCapabilities.length > 0
            ? activeCapabilities.join(' · ')
            : t('workspace.studyHub.statusUnset')}
        </p>
      </section>

      {/* Clean text-only underline navigation tabs */}
      <div
        role="tablist"
        aria-label={t('workspace.studyHub.modelsPageTitle')}
        className="mt-4 flex flex-wrap items-center gap-5 border-b border-[color:var(--ws-line)]"
      >
        {enabledTabs.map(({ id, label }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`study-models-tab-${id}`}
              onClick={() => setActiveTab(id)}
              className={cn(
                '-mb-px inline-flex h-10 items-center border-b-2 px-0.5 text-[14px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[color:var(--ws-accent)]',
                active
                  ? 'border-[#166534] font-semibold text-[color:var(--ws-ink)] dark:border-[#22c55e]'
                  : 'border-transparent font-medium text-[color:var(--ws-ink-mute)] hover:text-[color:var(--ws-ink)]',
              )}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Active configuration content directly on the unified page surface */}
      <div className="flex min-h-[540px] flex-1 flex-col pt-5">
        {activeTab === 'providers' ? (
          <ServerSettingsGate>
            {(view, apply) => (
              <ModelServicesPanel
                view={view}
                apply={apply}
                tabs={serviceTabs}
                tab={serviceTab}
                onTabChange={setServiceTab}
              />
            )}
          </ServerSettingsGate>
        ) : null}

        {activeTab === 'stages' ? (
          <ServerSettingsGate>
            {(view, apply) => (
              <CourseModelMap
                view={view}
                apply={apply}
                onManageProviders={(section) => {
                  if (section === 'model-services') {
                    setServiceTab('providers');
                    setActiveTab('providers');
                  } else if (section === 'token-plan') {
                    setActiveTab('plans');
                  }
                }}
              />
            )}
          </ServerSettingsGate>
        ) : null}

        {activeTab === 'plans' ? (
          <ServerSettingsGate>
            {(view, apply) => (
              <TokenPlanSettings view={view} apply={apply} regionSlot={regionSlot} />
            )}
          </ServerSettingsGate>
        ) : null}
      </div>
    </div>
  );
}
