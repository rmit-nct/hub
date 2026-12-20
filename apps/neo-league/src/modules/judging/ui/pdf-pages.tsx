'use client';

import { useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

/** Every page of a PDF drawn in the page (PDF.js), so phones show it too. */
export default function PdfPages({ url }: { url: string }) {
  const [pages, setPages] = useState(0);
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <p className="p-4 text-sm">
        The PDF could not be shown here.{' '}
        <a href={url} target="_blank" rel="noopener" className="underline">
          Open it
        </a>
        .
      </p>
    );
  }
  return (
    <Document
      file={url}
      onLoadSuccess={(doc) => setPages(doc.numPages)}
      onLoadError={() => setFailed(true)}
      loading={
        <p className="p-4 text-muted-foreground text-sm">Loading the PDF…</p>
      }
      className="flex flex-col gap-2"
    >
      {Array.from({ length: pages }, (_, i) => (
        <Page
          key={i}
          pageNumber={i + 1}
          width={900}
          renderTextLayer={false}
          renderAnnotationLayer={false}
          className="nl-pdf-page overflow-hidden rounded border bg-white"
        />
      ))}
    </Document>
  );
}
