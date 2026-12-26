'use client';

import dynamic from 'next/dynamic';

// PDF.js needs the browser; load it only there.
const PdfPages = dynamic(() => import('./pdf-pages'), {
  ssr: false,
  loading: () => (
    <p className="p-4 text-muted-foreground text-sm">Loading the PDF…</p>
  ),
});

/** R5.judge.viewer: the submission's PDF inside the page, scrollable. */
export function PdfViewer({ url, title }: { url: string; title: string }) {
  return (
    <section
      aria-label={title}
      data-testid="pdf-viewer"
      className="max-h-[75vh] overflow-y-auto rounded-lg border bg-secondary/40 p-2"
    >
      <PdfPages url={url} />
    </section>
  );
}
