import { lookup } from 'node:dns/promises';
import { PDFDocument } from 'pdf-lib';

/** Pages of a PDF, or null when pdf-lib cannot open it. */
export async function countPdfPages(bytes: Uint8Array): Promise<number | null> {
  try {
    const doc = await PDFDocument.load(bytes, {
      ignoreEncryption: true,
      updateMetadata: false,
    });
    return doc.getPageCount();
  } catch {
    return null;
  }
}

/** Real network access for the demo-link check, sharing one 8 s deadline (D17). */
export function demoUrlDeps(timeoutMs = 8000) {
  const signal = AbortSignal.timeout(timeoutMs);
  return {
    async resolve(host: string): Promise<string[]> {
      const found = await lookup(host, { all: true, verbatim: true });
      return found.map((a) => a.address);
    },
    async request(url: string) {
      try {
        const res = await fetch(url, {
          method: 'GET',
          redirect: 'manual',
          signal,
          headers: {
            'user-agent': 'NEO League demo check (rmitneoleague.com)',
          },
          cache: 'no-store',
        });
        await res.body?.cancel();
        return { status: res.status, location: res.headers.get('location') };
      } catch (e) {
        if (signal.aborted) throw new Error('timeout');
        throw e;
      }
    },
  };
}
