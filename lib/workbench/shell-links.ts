/** The VexaBoard project repository, linked from the workspace account menu and About dialog. */
export const VEXABOARD_GITHUB_URL =
  process.env.NEXT_PUBLIC_GITHUB_URL?.trim() || 'https://github.com/vexaboard/vexaboard';

/**
 * Compatibility alias kept for upstream shell components and tests.
 * Points to the configured VexaBoard repository rather than upstream OpenMAIC.
 */
export const OPENMAIC_GITHUB_URL = VEXABOARD_GITHUB_URL;
