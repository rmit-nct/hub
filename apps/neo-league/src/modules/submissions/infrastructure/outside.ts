import { lookup } from 'node:dns';
import { lookup as lookupAll } from 'node:dns/promises';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import type { LookupFunction } from 'node:net';
import { PDFDocument } from 'pdf-lib';
import { isPrivateAddress } from '../domain';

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

/**
 * Resolves like the system does, but refuses to connect to a private
 * address: the check happens on the address actually used for the
 * connection (no DNS rebinding between check and fetch).
 */
const publicOnlyLookup: LookupFunction = (host, options, callback) => {
  lookup(host, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, '', 0);
    const list = Array.isArray(addresses) ? addresses : [];
    const bad =
      list.length === 0 || list.some((a) => isPrivateAddress(a.address));
    if (bad) return callback(new Error('private'), '', 0);
    const first = list[0];
    if (options.all) return callback(null, list as never, 0);
    return callback(null, first?.address ?? '', first?.family ?? 4);
  });
};

/** Real network access for the demo-link check, sharing one 8 s deadline (D17). */
export function demoUrlDeps(timeoutMs = 8000) {
  const signal = AbortSignal.timeout(timeoutMs);
  return {
    async resolve(host: string): Promise<string[]> {
      const found = await lookupAll(host, { all: true, verbatim: true });
      return found.map((a) => a.address);
    },
    request(url: string): Promise<{ status: number; location: string | null }> {
      return new Promise((resolve, reject) => {
        if (signal.aborted) return reject(new Error('timeout'));
        const target = new URL(url);
        const send = target.protocol === 'https:' ? httpsRequest : httpRequest;
        const req = send(
          target,
          {
            method: 'GET',
            lookup: publicOnlyLookup,
            signal,
            headers: {
              'user-agent': 'NEO League demo check (rmitneoleague.com)',
            },
          },
          (res) => {
            res.destroy();
            const location = res.headers.location;
            resolve({
              status: res.statusCode ?? 0,
              location: location ?? null,
            });
          }
        );
        req.on('error', (e) => {
          if (signal.aborted) return reject(new Error('timeout'));
          reject(e.message === 'private' ? e : new Error('connect'));
        });
        req.end();
      });
    },
  };
}
