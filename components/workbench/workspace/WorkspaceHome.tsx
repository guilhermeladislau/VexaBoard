'use client';

/**
 * Painel de Estudos — single-surface borderless study workspace inspired by
 * Notion, Obsidian, and Anki.
 *
 * Sections are separated by typography, spacing, and quiet 1D hairlines rather
 * than nested outlined cards. Crisp 1.5px borders are reserved strictly for
 * typing fields.
 */

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { LoaderCircle, Search } from 'lucide-react';
import { toast } from 'sonner';
import { useI18n } from '@/lib/hooks/use-i18n';
import { cn } from '@/lib/utils/cn';
import type { HomeDiscovery } from '@/lib/hooks/use-home-discovery';
import type { RunSnapshot } from '@/lib/generation-run-client/types';
import { useWorkbenchShellExtensions } from '@/lib/workbench/shell-extensions';
import type { CourseMentionSource } from '@/lib/workbench/course-mention';
import type { PromptSeed } from '@/lib/workbench/prompt-seed';
import { takePromptSeed } from '@/lib/workbench/prompt-seed';
import {
  useComposerMaterials,
  useMaterialSeed,
  type MaterialSeed,
} from '@/components/workbench/compose-extras';
import { createWorkbenchSession, WorkbenchApiError } from '@/lib/workbench/session-store';
import {
  fetchMaterialMentionListing,
  materialAttachable,
  materialMentionCandidates,
  stagedMaterialOf,
  type MaterialMentionCandidate,
} from '@/lib/workbench/material-mention';
import { formatMaterialBytes } from '@/lib/workbench/material-library-client';
import { WORKBENCH_MATERIAL_ACCEPT } from '@/lib/workbench/material-upload-policy';
import { MAX_COMPOSER_MATERIALS } from '@/lib/workbench/material-upload-scheduling';
import { useModelSettingsView } from '@/lib/model-settings/use-model-settings';
import { effectiveTarget } from '@/lib/model-settings/capabilities';
import { providerLabel } from '@/lib/model-settings/edit';
import { requestSettingsSection } from '@/lib/workbench/settings-intent';
import { WORKSPACE_COURSES_VIEW, WORKSPACE_LIBRARY_VIEW } from '@/lib/workbench/workspace-panes';

type StudyFormat = 'lesson' | 'summary' | 'exercises' | 'practice';

const FORMAT_OPTIONS: readonly {
  readonly id: StudyFormat;
  readonly labelKey: string;
  readonly descKey: string;
  readonly promptKey: string;
}[] = [
  {
    id: 'lesson',
    labelKey: 'workspace.studyHub.formatLesson',
    descKey: 'workspace.studyHub.formatLessonDesc',
    promptKey: 'workspace.studyHub.promptPrefixLesson',
  },
  {
    id: 'summary',
    labelKey: 'workspace.studyHub.formatSummary',
    descKey: 'workspace.studyHub.formatSummaryDesc',
    promptKey: 'workspace.studyHub.promptPrefixSummary',
  },
  {
    id: 'exercises',
    labelKey: 'workspace.studyHub.formatExercises',
    descKey: 'workspace.studyHub.formatExercisesDesc',
    promptKey: 'workspace.studyHub.promptPrefixExercises',
  },
  {
    id: 'practice',
    labelKey: 'workspace.studyHub.formatPractice',
    descKey: 'workspace.studyHub.formatPracticeDesc',
    promptKey: 'workspace.studyHub.promptPrefixPractice',
  },
];

function fileExtensionLabel(name: string): string {
  const dot = name.lastIndexOf('.');
  if (dot <= 0 || dot === name.length - 1) return 'ARQ';
  return name.slice(dot + 1, dot + 5).toUpperCase();
}

function formatShortDate(timestamp: number | undefined, locale: string): string {
  if (!timestamp) return '';
  try {
    return new Intl.DateTimeFormat(locale, {
      day: '2-digit',
      month: 'short',
    }).format(new Date(timestamp));
  } catch {
    return '';
  }
}

export function WorkspaceHome({
  composerReset,
  courseOptions,
  courses,
  courseRuns,
  onOpenSession,
  onOpenSessionAfterLeaving,
  materialSeed,
  onMaterialSeedConsumed,
  promptSeed,
  onPromptSeedConsumed,
  onOpenSettings,
  onOpenCourse,
  onOpenView,
}: {
  readonly composerReset: number;
  readonly courseOptions: readonly CourseMentionSource[];
  readonly courses?: HomeDiscovery;
  readonly courseRuns?: ReadonlyMap<string, RunSnapshot>;
  readonly onOpenSession: (sessionId: string) => void;
  readonly onOpenSessionAfterLeaving: (sessionId: string) => void;
  readonly materialSeed?: MaterialSeed | null;
  readonly onMaterialSeedConsumed?: (key: number) => void;
  readonly promptSeed?: PromptSeed | null;
  readonly onPromptSeedConsumed?: (key: number) => void;
  readonly onOpenSettings?: () => void;
  readonly onOpenCourse?: (courseId: string) => void;
  readonly onOpenView?: (view: string) => void;
}) {
  const { t, locale } = useI18n();
  const extensions = useWorkbenchShellExtensions();
  const { homeSection } = extensions;
  const hasModelsView = useMemo(
    () => Boolean(extensions.navItems?.some((item) => item.id === 'models')),
    [extensions.navItems],
  );

  const modelView = useModelSettingsView();
  const activeLlm = effectiveTarget(modelView, 'llm');
  const activeModelText = useMemo(() => {
    if (!activeLlm || !modelView) return null;
    const pName = providerLabel(modelView, activeLlm.providerId);
    return activeLlm.modelId ? `${pName} / ${activeLlm.modelId}` : pName;
  }, [activeLlm, modelView]);

  const subjectId = useId();
  const notesId = useId();
  const formatLegendId = useId();
  const subjectInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const [courseFilter, setCourseFilter] = useState('');
  const [subject, setSubject] = useState('');
  const [format, setFormat] = useState<StudyFormat>('lesson');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const materials = useComposerMaterials();
  const stagedIds = useMemo(
    () => new Set(materials.materials.map((item) => item.materialId)),
    [materials.materials],
  );

  // Reset form when the user clicks "Nova aula" while already on Home.
  const prevResetRef = useRef(composerReset);
  useEffect(() => {
    if (composerReset === prevResetRef.current) return;
    prevResetRef.current = composerReset;
    setSubject('');
    setNotes('');
    setFormat('lesson');
    materials.startOver();
    subjectInputRef.current?.focus();
  }, [composerReset, materials]);

  // Receive a material sent from the Library ("Estudar com este material").
  useMaterialSeed({
    seed: materialSeed,
    targeted: materialSeed?.target.kind === 'home',
    materials,
    onConsumed: onMaterialSeedConsumed,
  });

  // Fetch recent materials from the owner's library so PDFs/handouts are one click away.
  const [libraryItems, setLibraryItems] = useState<readonly MaterialMentionCandidate[]>([]);

  const reloadLibrary = useCallback(async (signal?: AbortSignal) => {
    const listed = await fetchMaterialMentionListing({ query: '', signal });
    if (signal?.aborted) return;
    const candidates = materialMentionCandidates(listed, new Set());
    setLibraryItems(candidates);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void reloadLibrary(controller.signal);
    return () => controller.abort();
  }, [reloadLibrary]);

  // Refresh the handout list after a new upload finishes inside the form.
  const stagedCount = materials.materials.length;
  const prevStagedCount = useRef(stagedCount);
  useEffect(() => {
    if (stagedCount > prevStagedCount.current) {
      void reloadLibrary();
    }
    prevStagedCount.current = stagedCount;
  }, [stagedCount, reloadLibrary]);

  const openModelsSurface = useCallback(() => {
    if (hasModelsView && onOpenView) {
      onOpenView('models');
      return;
    }
    requestSettingsSection('model-services');
    onOpenSettings?.();
  }, [hasModelsView, onOpenSettings, onOpenView]);

  const allNotebooks = useMemo(() => {
    if (courses) {
      return [...courses.classrooms]
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
        .map((c) => ({
          id: c.id,
          name: c.name || t('workspace.untitledCourse'),
          sceneCount: c.sceneCount,
          updatedAt: c.updatedAt,
        }));
    }
    return courseOptions.map((c) => ({
      id: c.id,
      name: c.name || t('workspace.untitledCourse'),
      sceneCount: undefined as number | undefined,
      updatedAt: undefined as number | undefined,
    }));
  }, [courses, courseOptions, t]);

  const showFilter = allNotebooks.length > 3 || courseFilter.length > 0;

  const filteredNotebooks = useMemo(() => {
    const q = courseFilter.trim().toLowerCase();
    const list = q
      ? allNotebooks.filter((item) => item.name.toLowerCase().includes(q))
      : allNotebooks;
    return list.slice(0, 8);
  }, [allNotebooks, courseFilter]);

  const visibleMaterials = useMemo(() => libraryItems.slice(0, 6), [libraryItems]);
  const activeFormatOption =
    FORMAT_OPTIONS.find((item) => item.id === format) ?? FORMAT_OPTIONS[0];

  const launchStudySession = useCallback(
    async (promptText: string) => {
      const trimmed = promptText.trim();
      if (!trimmed || submitting) return;
      if (materials.sendBlock) {
        toast.info(t('workspace.studyHub.uploadingFile'));
        return;
      }
      setSubmitting(true);
      const sentMaterials = materials.materials;
      try {
        const session = await createWorkbenchSession({
          prompt: trimmed,
          materials: sentMaterials.length > 0 ? sentMaterials : undefined,
        });
        if (mountedRef.current) {
          setSubject('');
          setNotes('');
          materials.removeSent(sentMaterials);
          onOpenSession(session.id);
        } else {
          onOpenSessionAfterLeaving(session.id);
        }
      } catch (err) {
        const message =
          err instanceof WorkbenchApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : t('workbench.launch.createFailed');
        toast.error(message);
      } finally {
        if (mountedRef.current) setSubmitting(false);
      }
    },
    [materials, onOpenSession, onOpenSessionAfterLeaving, submitting, t],
  );

  // Honour tour / external prompt seeds cleanly.
  useEffect(() => {
    if (!promptSeed || !takePromptSeed(promptSeed.key)) return;
    onPromptSeedConsumed?.(promptSeed.key);
    if (promptSeed.send) {
      void launchStudySession(promptSeed.text);
    } else {
      setSubject(promptSeed.text);
      subjectInputRef.current?.focus();
    }
  }, [launchStudySession, onPromptSeedConsumed, promptSeed]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanSubject = subject.trim();
    if (!cleanSubject) {
      subjectInputRef.current?.focus();
      return;
    }
    const parts = [t(activeFormatOption.promptKey, { subject: cleanSubject })];
    const cleanNotes = notes.trim();
    if (cleanNotes) {
      parts.push(t('workspace.studyHub.promptNotesLine', { notes: cleanNotes }));
    }
    void launchStudySession(parts.join('\n\n'));
  };

  const canSubmit = subject.trim().length > 0 && !submitting && !materials.sendBlock;

  return (
    <main
      data-testid="pro-workspace-home"
      aria-label={t('workspace.homeAria')}
      className="ws-canvas relative flex min-w-0 flex-1 flex-col overflow-y-auto"
    >
      <div className="mx-auto flex w-full max-w-[1160px] flex-1 flex-col px-6 pb-16 sm:px-10">
        {/* Clean editorial page header — single quiet hairline underneath */}
        <header className="ws-app-topbar" data-testid="study-hub-topbar">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="text-[23px] font-bold tracking-[-0.022em] text-[color:var(--ws-ink)]">
              {t('workspace.studyHub.pageTitle')}
            </h1>
            <span className="text-[13.5px] tabular-nums text-[color:var(--ws-ink-mute)]">
              {t('workspace.studyHub.counts', {
                courses: allNotebooks.length,
                materials: libraryItems.length,
              })}
            </span>
          </div>

          {courses ? (
            <button
              type="button"
              data-testid="study-hub-import-zip"
              disabled={courses.importing}
              onClick={() => courses.triggerImport()}
              className="ws-btn-quiet"
            >
              {t('workspace.studyHub.importZip')}
            </button>
          ) : null}
        </header>

        {/* Two-column borderless surface split */}
        <div className="mt-8 grid grid-cols-1 items-start gap-10 xl:grid-cols-[1.25fr_1fr] xl:gap-12">
          {/* Left column: Notebooks index + Materials list */}
          <div className="flex min-w-0 flex-col gap-10">
            {/* Section 1: Seus Cadernos e Aulas */}
            <section data-testid="study-hub-notebooks">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-[16px] font-bold tracking-[-0.015em] text-[color:var(--ws-ink)]">
                  {t('workspace.studyHub.notebooksTitle')}
                </h2>
                {onOpenView ? (
                  <button
                    type="button"
                    onClick={() => onOpenView(WORKSPACE_COURSES_VIEW)}
                    className="text-[13px] font-medium text-[color:var(--ws-ink-mute)] underline-offset-4 hover:text-[color:var(--ws-ink)] hover:underline"
                  >
                    {t('workspace.studyHub.viewAllNotebooks')}
                  </button>
                ) : null}
              </div>

              {showFilter ? (
                <label className="relative mt-3 flex h-8 w-full max-w-xs items-center">
                  <Search
                    className="pointer-events-none absolute left-2.5 size-3.5 text-[color:var(--ws-ink-mute)]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    data-testid="study-hub-notebook-filter"
                    value={courseFilter}
                    onChange={(event) => setCourseFilter(event.target.value)}
                    placeholder={t('workspace.studyHub.filterPlaceholder')}
                    aria-label={t('workspace.studyHub.filterPlaceholder')}
                    className="ws-field-input ws-field-input-search h-8 text-[13.5px]"
                  />
                </label>
              ) : null}

              {filteredNotebooks.length > 0 ? (
                <ul className="mt-3 divide-y divide-[color:var(--ws-line-soft)] border-y border-[color:var(--ws-line)]">
                  {filteredNotebooks.map((course) => {
                    const activeRun = courseRuns?.get(course.id);
                    const isGenerating =
                      activeRun !== undefined &&
                      activeRun.state !== 'completed' &&
                      activeRun.state !== 'ended';
                    const dateLabel = formatShortDate(course.updatedAt, locale);
                    const pagesLabel =
                      typeof course.sceneCount === 'number'
                        ? course.sceneCount === 1
                          ? t('workspace.studyHub.pagesCount_one', { count: 1 })
                          : t('workspace.studyHub.pagesCount_other', {
                              count: course.sceneCount,
                            })
                        : null;

                    return (
                      <li key={course.id} data-testid={`study-notebook-card-${course.id}`}>
                        <button
                          type="button"
                          disabled={isGenerating || !onOpenCourse}
                          onClick={() => onOpenCourse?.(course.id)}
                          className="group flex w-full items-baseline justify-between gap-4 px-2 py-3 text-left transition-colors hover:bg-[color:var(--ws-tint)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[color:var(--ws-accent)] disabled:cursor-default disabled:opacity-60"
                        >
                          <span className="min-w-0 flex-1 truncate text-[14.5px] font-semibold text-[color:var(--ws-ink)] group-hover:text-[#166534] dark:group-hover:text-[#4ade80]">
                            {course.name}
                          </span>
                          <span className="shrink-0 text-[13px] tabular-nums text-[color:var(--ws-ink-mute)]">
                            {isGenerating ? (
                              t('workspace.studyHub.submittingBtn')
                            ) : (
                              <>
                                {pagesLabel}
                                {pagesLabel && dateLabel ? ' · ' : ''}
                                {dateLabel}
                              </>
                            )}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : courseFilter.trim() ? (
                <p className="mt-3 text-[14px] text-[color:var(--ws-ink-mute)]">
                  {t('workspace.studyHub.emptyFilterBody', { query: courseFilter.trim() })}
                </p>
              ) : (
                <p className="mt-2.5 text-[14px] leading-relaxed text-[color:var(--ws-ink-mute)]">
                  {t('workspace.studyHub.emptyNotebooksBody')}
                </p>
              )}
            </section>

            {/* Section 2: Materiais e Apostilas (PDFs) */}
            <section data-testid="study-hub-materials">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-[16px] font-bold tracking-[-0.015em] text-[color:var(--ws-ink)]">
                  {t('workspace.studyHub.materialsTitle')}
                </h2>
                {onOpenView ? (
                  <button
                    type="button"
                    onClick={() => onOpenView(WORKSPACE_LIBRARY_VIEW)}
                    className="text-[13px] font-medium text-[color:var(--ws-ink-mute)] underline-offset-4 hover:text-[color:var(--ws-ink)] hover:underline"
                  >
                    {t('workspace.studyHub.manageMaterials')}
                  </button>
                ) : null}
              </div>

              {visibleMaterials.length > 0 ? (
                <ul className="mt-3 divide-y divide-[color:var(--ws-line-soft)] border-y border-[color:var(--ws-line)]">
                  {visibleMaterials.map((item) => {
                    const isStaged = stagedIds.has(item.materialId);
                    const attachable = materialAttachable(item.extractionStatus);
                    return (
                      <li
                        key={item.materialId}
                        className="flex items-center justify-between gap-3 px-2 py-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14px] font-medium text-[color:var(--ws-ink)]">
                            {item.name}
                          </p>
                          <p className="mt-0.5 text-[12.5px] tabular-nums text-[color:var(--ws-ink-mute)]">
                            {fileExtensionLabel(item.name)} ·{' '}
                            {formatMaterialBytes(item.bytes, locale)}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={!attachable || isStaged}
                          onClick={() => {
                            materials.addExisting(stagedMaterialOf(item));
                            subjectInputRef.current?.focus();
                          }}
                          className={cn(
                            'ws-btn-quiet shrink-0',
                            isStaged && 'text-[#166534] dark:text-[#4ade80]',
                          )}
                        >
                          {isStaged
                            ? t('workspace.studyHub.selectedInForm')
                            : t('workspace.studyHub.useInLesson')}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="mt-2.5">
                  <p className="text-[14px] leading-relaxed text-[color:var(--ws-ink-mute)]">
                    {t('workspace.studyHub.emptyMaterialsBody')}
                  </p>
                  {materials.enabled ? (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="ws-btn-quiet mt-3"
                    >
                      {t('workspace.studyHub.uploadMaterialBtn')}
                    </button>
                  ) : null}
                </div>
              )}
            </section>
          </div>

          {/* Right column: Borderless "Montar Nova Aula" form */}
          <form
            onSubmit={handleSubmit}
            data-testid="study-hub-form"
            className="flex min-w-0 flex-col gap-5 xl:border-l xl:border-[color:var(--ws-line)] xl:pl-12"
          >
            <div>
              <h2 className="text-[16px] font-bold tracking-[-0.015em] text-[color:var(--ws-ink)]">
                {t('workspace.studyHub.formTitle')}
              </h2>
              <p className="mt-1 text-[13.5px] leading-snug text-[color:var(--ws-ink-mute)]">
                {t('workspace.studyHub.formSubtitle')}
              </p>
            </div>

            {/* Field 1: Disciplina ou assunto */}
            <div>
              <label
                htmlFor={subjectId}
                className="mb-1.5 block text-[13.5px] font-semibold text-[color:var(--ws-ink)]"
              >
                {t('workspace.studyHub.subjectLabel')}
              </label>
              <input
                id={subjectId}
                ref={subjectInputRef}
                data-testid="study-form-subject"
                type="text"
                required
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                placeholder={t('workspace.studyHub.subjectPlaceholder')}
                className="ws-field-input h-10"
              />
            </div>

            {/* Field 2: Formato do material (borderless segmented control) */}
            <div>
              <span
                id={formatLegendId}
                className="mb-1.5 block text-[13.5px] font-semibold text-[color:var(--ws-ink)]"
              >
                {t('workspace.studyHub.formatLabel')}
              </span>
              <div
                role="radiogroup"
                aria-labelledby={formatLegendId}
                className="ws-segmented"
              >
                {FORMAT_OPTIONS.map((option) => {
                  const selected = format === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      data-testid={`study-format-${option.id}`}
                      onClick={() => setFormat(option.id)}
                      className="ws-segment-btn"
                    >
                      {t(option.labelKey)}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[12.5px] text-[color:var(--ws-ink-mute)]">
                {t(activeFormatOption.descKey)}
              </p>
            </div>

            {/* Field 3: Tópicos específicos ou observações */}
            <div>
              <label
                htmlFor={notesId}
                className="mb-1.5 block text-[13.5px] font-semibold text-[color:var(--ws-ink)]"
              >
                {t('workspace.studyHub.notesLabel')}
              </label>
              <textarea
                id={notesId}
                data-testid="study-form-notes"
                rows={3}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder={t('workspace.studyHub.notesPlaceholder')}
                className="ws-field-input min-h-[84px] resize-y"
              />
            </div>

            {/* Field 4: Arquivos de referência */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13.5px] font-semibold text-[color:var(--ws-ink)]">
                  {t('workspace.studyHub.filesLabel')}
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept={WORKBENCH_MATERIAL_ACCEPT}
                  className="hidden"
                  onChange={(event) => {
                    const files = event.target.files;
                    if (files && files.length > 0) {
                      materials.addFiles(files);
                    }
                    event.target.value = '';
                  }}
                />
                <button
                  type="button"
                  data-testid="study-form-attach"
                  disabled={!materials.enabled}
                  onClick={() => fileInputRef.current?.click()}
                  className="ws-btn-quiet"
                >
                  {t('workspace.studyHub.addFileBtn')}
                </button>
              </div>

              {materials.attachments.length > 0 ? (
                <ul className="mt-2.5 divide-y divide-[color:var(--ws-line-soft)] border-y border-[color:var(--ws-line)]">
                  {materials.attachments.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex items-center justify-between gap-2 py-2 text-[13px]"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        {entry.status === 'uploading' ? (
                          <LoaderCircle
                            className="size-3.5 shrink-0 animate-spin text-[color:var(--ws-ink-mute)]"
                            aria-hidden="true"
                          />
                        ) : null}
                        <span className="truncate font-medium text-[color:var(--ws-ink)]">
                          {entry.name}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => materials.removeAttachment(entry.id)}
                        className="shrink-0 text-[12.5px] font-medium text-[color:var(--ws-ink-mute)] underline-offset-2 hover:text-[#b91c1c] hover:underline"
                      >
                        {t('workspace.studyHub.removeFile')}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}

              {materials.notice ? (
                <p className="mt-1.5 text-[12.5px] text-[#b91c1c] dark:text-[#f87171]">
                  {t('workbench.material.capRefused', {
                    count: materials.notice.attempted,
                    max: MAX_COMPOSER_MATERIALS,
                    room: materials.notice.room,
                  })}
                </p>
              ) : null}
            </div>

            {/* Primary submit button + quiet plain-text active model line */}
            <div className="flex flex-col gap-3 pt-1">
              <button
                type="submit"
                data-testid="study-form-submit"
                disabled={!canSubmit}
                className="ws-btn-primary w-full"
              >
                {submitting ? (
                  <>
                    <LoaderCircle className="size-4 shrink-0 animate-spin" aria-hidden="true" />
                    <span>{t('workspace.studyHub.submittingBtn')}</span>
                  </>
                ) : (
                  <span>{t('workspace.studyHub.submitBtn')}</span>
                )}
              </button>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[color:var(--ws-ink-mute)]">
                <span className="truncate">
                  {activeModelText
                    ? t('workspace.studyHub.activeEngineLabel', { model: activeModelText })
                    : t('workspace.studyHub.activeEngineUnset')}
                </span>
                <button
                  type="button"
                  onClick={openModelsSurface}
                  className="shrink-0 font-medium text-[color:var(--ws-ink)] underline decoration-[color:var(--ws-line)] underline-offset-4 hover:decoration-current"
                >
                  {t('workspace.studyHub.changeEngineBtn')}
                </button>
              </div>
            </div>
          </form>
        </div>

        {homeSection ? (
          <div className="mt-10 w-full" data-testid="pro-workspace-host-section">
            {homeSection}
          </div>
        ) : null}
      </div>
    </main>
  );
}
