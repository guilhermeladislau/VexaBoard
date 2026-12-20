import type { SettingsSection } from '@/lib/types/settings';

let pendingSection: SettingsSection | undefined;

/**
 * Request a specific SettingsDialog section before opening the dialog via a
 * parameterless `onOpenSettings()` callback (keeps shell wiring minimal while
 * letting study-desk buttons jump straight to API Keys or Course Models).
 */
export function requestSettingsSection(section: SettingsSection): void {
  pendingSection = section;
}

/** Read and clear any pending settings section request. */
export function consumeRequestedSettingsSection(): SettingsSection | undefined {
  const next = pendingSection;
  pendingSection = undefined;
  return next;
}
