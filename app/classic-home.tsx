'use client';

import dynamic from 'next/dynamic';

/*
 * `/` renders either this Classic home or the workspace, chosen on the server
 * (see app/page.tsx). Both are imported by the page, so without this split the
 * workspace home also downloaded the whole Classic home and its settings
 * dialog. The content still renders on the server; only its chunk is separate.
 */
const ClassicHomeContent = dynamic(() =>
  import('./classic-home-content').then((m) => m.ClassicHomePage),
);

/** The Classic home rendered at `/` when the workbench entry is off. */
export function ClassicHomePage({ maxDocumentBytes }: { maxDocumentBytes: number }) {
  return <ClassicHomeContent maxDocumentBytes={maxDocumentBytes} />;
}
