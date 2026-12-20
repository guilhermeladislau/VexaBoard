'use client';

import { useMemo } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { useI18n } from '@/lib/hooks/use-i18n';
import {
  WorkbenchShellExtensionsProvider,
  type WorkbenchShellExtensions,
} from '@/lib/workbench/shell-extensions';
import { WorkspaceShell } from '@/components/workbench/workspace/WorkspaceShell';
import { StudyModelsPage } from '@/components/workbench/workspace/StudyModelsPage';

/** Integration seam for the local study workspace shell. */
export function WorkspaceEntry() {
  const { t } = useI18n();
  const modelsLabel = t('workspace.studyHub.openModels');
  const extensions = useMemo<WorkbenchShellExtensions>(
    () => ({
      guideCourse: false,
      navItems: [
        {
          id: 'models',
          label: modelsLabel,
          icon: SlidersHorizontal,
          render: () => <StudyModelsPage />,
        },
      ],
    }),
    [modelsLabel],
  );

  return (
    <WorkbenchShellExtensionsProvider value={extensions}>
      <WorkspaceShell defaultNavOpen disableAutoTour />
    </WorkbenchShellExtensionsProvider>
  );
}
