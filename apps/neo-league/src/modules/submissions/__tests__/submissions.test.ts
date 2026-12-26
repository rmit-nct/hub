import fc from 'fast-check';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { checkDemoUrl, type UrlCheckDeps } from '../application/url-check';
import {
  checkPdf,
  checkpointView,
  descriptionProblem,
  isPrivateAddress,
  looksLikePdf,
  submitConfirmText,
  wordCount,
} from '../domain';
import { countPdfPages } from '../infrastructure/outside';

async function pdf(pages: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage();
  return doc.save();
}

describe('PDF checks', () => {
  it('[R4.submit.cp1] a real PDF up to 20 MB passes; anything else is named', async () => {
    const bytes = await pdf(1);
    expect(looksLikePdf(bytes)).toBe(true);
    expect(await countPdfPages(bytes)).toBe(1);
    expect(checkPdf('cp1', bytes.byteLength, true, 1)).toEqual({
      ok: true,
      pages: 1,
      size: bytes.byteLength,
    });
    const fake = new TextEncoder().encode(
      'PK\u0003\u0004 a zip renamed to .pdf'
    );
    expect(looksLikePdf(fake)).toBe(false);
    expect(checkPdf('cp1', fake.byteLength, false, null)).toMatchObject({
      ok: false,
      code: 'NL_NOT_A_PDF',
    });
    expect(checkPdf('cp1', 20 * 1024 * 1024 + 1, true, 3)).toMatchObject({
      ok: false,
      code: 'NL_FILE_TOO_LARGE',
    });
  });

  it('[R4.submit.cp1] a broken file that starts like a PDF is still refused', async () => {
    const broken = new TextEncoder().encode('%PDF-1.7 truncated');
    expect(await countPdfPages(broken)).toBeNull();
    expect(checkPdf('cp1', broken.byteLength, true, null)).toMatchObject({
      ok: false,
      code: 'NL_NOT_A_PDF',
    });
  });

  it('[R4.submit.cp2] the deck needs at least 5 pages, and the form says how many it has', async () => {
    expect(await countPdfPages(await pdf(4))).toBe(4);
    const four = checkPdf('cp2', 1000, true, 4);
    expect(four).toMatchObject({ ok: false, code: 'NL_TOO_FEW_PAGES' });
    expect(!four.ok && four.message).toContain('4 pages');
    expect(checkPdf('cp2', 1000, true, 5).ok).toBe(true);
  });
});

describe('CP3 description', () => {
  it('[R4.submit.cp3] the live word count accepts 100–300 words', () => {
    const words = (n: number) =>
      Array.from({ length: n }, (_, i) => `w${i}`).join(' ');
    expect(wordCount('  two\n words ')).toBe(2);
    expect(descriptionProblem(words(99))).toContain('at least 100');
    expect(descriptionProblem(words(100))).toBeNull();
    expect(descriptionProblem(words(300))).toBeNull();
    expect(descriptionProblem(words(301))).toContain('keep it to 300');
  });
});

describe('demo link check (D17)', () => {
  it('[R4.submit.cp3] private, loopback and link-local addresses are refused', () => {
    for (const ip of [
      '10.0.0.5',
      '127.0.0.1',
      '169.254.169.254',
      '172.20.1.1',
      '192.168.1.1',
      '100.64.0.1',
      '0.0.0.0',
      '::1',
      'fd00::1',
      'fe80::1',
      '::ffff:10.1.2.3',
    ]) {
      expect(isPrivateAddress(ip)).toBe(true);
    }
    // Spellings the URL parser produces for http://[::ffff:127.0.0.1]/ and friends.
    for (const ip of [
      '::ffff:7f00:1',
      '[::ffff:a9fe:a9fe]',
      '::7f00:1',
      '0:0:0:0:0:ffff:127.0.0.1',
      '64:ff9b::a00:1',
      '2002:c0a8:101::1',
      'fe80::1%eth0',
      'not-an-ip',
    ]) {
      expect(isPrivateAddress(ip)).toBe(true);
    }
    for (const ip of [
      '8.8.8.8',
      '76.76.21.21',
      '2606:4700::6810:84e5',
      '::ffff:808:808',
    ]) {
      expect(isPrivateAddress(ip)).toBe(false);
    }
  });

  it('[R4.submit.cp3] every address in 10.0.0.0/8 and 192.168.0.0/16 is private', () => {
    fc.assert(
      fc.property(fc.nat(255), fc.nat(255), fc.nat(255), (b, c, d) => {
        expect(isPrivateAddress(`10.${b}.${c}.${d}`)).toBe(true);
        expect(isPrivateAddress(`192.168.${c}.${d}`)).toBe(true);
      })
    );
  });

  const deps = (
    hosts: Record<string, string[]>,
    answers: Record<string, { status: number; location?: string } | 'timeout'>
  ): UrlCheckDeps => ({
    resolve: async (host) => {
      const found = hosts[host];
      if (!found) throw new Error('ENOTFOUND');
      return found;
    },
    request: async (url) => {
      const a = answers[url];
      if (a === 'timeout') throw new Error('timeout');
      if (!a) throw new Error('ECONNREFUSED');
      return { status: a.status, location: a.location ?? null };
    },
  });

  it('[R4.submit.cp3] a public site that answers 200–399 is reachable', async () => {
    const r = await checkDemoUrl(
      'https://demo.example.com',
      deps(
        { 'demo.example.com': ['76.76.21.21'] },
        { 'https://demo.example.com/': { status: 200 } }
      )
    );
    expect(r).toMatchObject({ allowed: true, reachable: true, status: 200 });
  });

  it('[R4.submit.cp3] only http and https are allowed; a host resolving to a private address is refused before connecting', async () => {
    expect(
      (await checkDemoUrl('ftp://demo.example.com', deps({}, {}))).allowed
    ).toBe(false);
    expect(
      (await checkDemoUrl('http://localhost:3000', deps({}, {}))).allowed
    ).toBe(false);
    const sneaky = await checkDemoUrl(
      'https://intranet.example.com',
      deps({ 'intranet.example.com': ['10.1.1.1'] }, {})
    );
    expect(sneaky).toMatchObject({ allowed: false, reachable: false });
  });

  it('[R4.submit.cp3] a redirect into a private address is refused too', async () => {
    const r = await checkDemoUrl(
      'https://a.example.com',
      deps(
        { 'a.example.com': ['76.76.21.21'] },
        {
          'https://a.example.com/': {
            status: 302,
            location: 'http://127.0.0.1/admin',
          },
        }
      )
    );
    expect(r.allowed).toBe(false);
  });

  it('[R4.submit.cp3] at most 3 redirects are followed', async () => {
    const hosts = { 'r.example.com': ['76.76.21.21'] };
    const chain = (n: number) => {
      const answers: Record<string, { status: number; location?: string }> = {};
      for (let i = 0; i < n; i++) {
        answers[`https://r.example.com/${i}`] = {
          status: 301,
          location: `/${i + 1}`,
        };
      }
      answers[`https://r.example.com/${n}`] = { status: 200 };
      return answers;
    };
    expect(
      (await checkDemoUrl('https://r.example.com/0', deps(hosts, chain(3))))
        .reachable
    ).toBe(true);
    const four = await checkDemoUrl(
      'https://r.example.com/0',
      deps(hosts, chain(4))
    );
    expect(four).toMatchObject({
      allowed: true,
      reachable: false,
      reason: 'More than 3 redirects.',
    });
  });

  it('[R4.submit.cp3] no answer in 8 seconds, an error status or a missing domain is not reachable but may still be submitted', async () => {
    const slow = await checkDemoUrl(
      'https://s.example.com',
      deps(
        { 's.example.com': ['76.76.21.21'] },
        { 'https://s.example.com/': 'timeout' }
      )
    );
    expect(slow).toMatchObject({
      allowed: true,
      reachable: false,
      reason: 'No answer within 8 seconds.',
    });
    const down = await checkDemoUrl(
      'https://d.example.com',
      deps(
        { 'd.example.com': ['76.76.21.21'] },
        { 'https://d.example.com/': { status: 503 } }
      )
    );
    expect(down).toMatchObject({
      allowed: true,
      reachable: false,
      status: 503,
    });
    const gone = await checkDemoUrl('https://gone.example.com', deps({}, {}));
    expect(gone).toMatchObject({ allowed: true, reachable: false });
  });
});

describe('submissions page', () => {
  it('[R4.submit.status] a checkpoint is not open yet, open, submitted or missed', () => {
    expect(checkpointView(100, 200, 50, 0)).toEqual({ state: 'upcoming' });
    expect(checkpointView(100, 200, 150, 0)).toEqual({ state: 'open' });
    expect(checkpointView(100, 200, 150, 2)).toEqual({
      state: 'submitted',
      open: true,
    });
    expect(checkpointView(100, 200, 200, 1)).toEqual({
      state: 'submitted',
      open: false,
    });
    expect(checkpointView(100, 200, 200, 0)).toEqual({ state: 'missed' });
  });

  it('[R4.submit.up-to-three] the confirmation says how many submissions are left and that the last one is judged', () => {
    expect(submitConfirmText(0)).toContain('2 more submissions');
    expect(submitConfirmText(1)).toContain('1 more submission.');
    expect(submitConfirmText(2)).toContain('last submission');
    expect(submitConfirmText(0)).toContain('resets its time for Speed Points');
  });
});
