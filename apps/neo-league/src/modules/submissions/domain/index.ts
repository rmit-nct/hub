/** Checkpoint submissions (R4.submit.*): rules that need no I/O. */

export type CheckpointKey = 'cp1' | 'cp2' | 'cp3';

export const MAX_SUBMISSIONS = 3;
export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MIN_DECK_PAGES = 5;
export const DESCRIPTION_WORDS = { min: 100, max: 300 } as const;

/** Words as the database counts them: runs of non-space characters. */
export function wordCount(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function descriptionProblem(text: string): string | null {
  const n = wordCount(text);
  if (n < DESCRIPTION_WORDS.min) {
    return `${n} words; write at least ${DESCRIPTION_WORDS.min}.`;
  }
  if (n > DESCRIPTION_WORDS.max) {
    return `${n} words; keep it to ${DESCRIPTION_WORDS.max}.`;
  }
  return null;
}

/** A PDF starts with "%PDF-" (possibly after a few bytes of junk). */
export function looksLikePdf(head: Uint8Array): boolean {
  const text = String.fromCharCode(...head.slice(0, 1024));
  return text.includes('%PDF-');
}

export type FileCheck =
  | { ok: true; pages: number; size: number }
  | {
      ok: false;
      code: 'NL_NOT_A_PDF' | 'NL_FILE_TOO_LARGE' | 'NL_TOO_FEW_PAGES';
      message: string;
    };

/** R4.submit.cp1 / cp2: size, real PDF, and (CP2) at least 5 pages. */
export function checkPdf(
  key: CheckpointKey,
  size: number,
  isPdf: boolean,
  pages: number | null
): FileCheck {
  if (size > MAX_FILE_BYTES) {
    return {
      ok: false,
      code: 'NL_FILE_TOO_LARGE',
      message: 'The file is larger than 20 MB.',
    };
  }
  if (!isPdf || pages === null || pages < 1) {
    return {
      ok: false,
      code: 'NL_NOT_A_PDF',
      message:
        'This file is not a PDF we can open. Export it as PDF and try again.',
    };
  }
  if (key === 'cp2' && pages < MIN_DECK_PAGES) {
    return {
      ok: false,
      code: 'NL_TOO_FEW_PAGES',
      message: `The deck has ${pages} page${pages === 1 ? '' : 's'}; it needs at least ${MIN_DECK_PAGES}.`,
    };
  }
  return { ok: true, pages, size };
}

/**
 * D17: addresses a demo link may never point to: private, loopback,
 * link-local, carrier-grade NAT, multicast and reserved ranges (IPv4 and
 * IPv6, including IPv4-mapped IPv6).
 */
export function isPrivateAddress(ip: string): boolean {
  const v4 = parseIpv4(ip);
  if (v4) return isPrivateV4(v4);
  const lower = ip.toLowerCase().replace(/^\[|\]$/g, '');
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(lower);
  if (mapped?.[1]) {
    const inner = parseIpv4(mapped[1]);
    return inner ? isPrivateV4(inner) : true;
  }
  if (!lower.includes(':')) return true;
  if (lower === '::' || lower === '::1') return true;
  const first = Number.parseInt(lower.split(':')[0] || '0', 16);
  if (Number.isNaN(first)) return true;
  if ((first & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
  if ((first & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
  if ((first & 0xff00) === 0xff00) return true; // ff00::/8 multicast
  if (lower.startsWith('64:ff9b:') || lower.startsWith('2001:db8:'))
    return true;
  return false;
}

function parseIpv4(ip: string): number[] | null {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
  if (!m) return null;
  const parts = m.slice(1).map(Number);
  return parts.every((p) => p <= 255) ? parts : null;
}

function isPrivateV4([a = 0, b = 0, c = 0]: number[]): boolean {
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0 && c === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

export interface UrlCheck {
  /** False when the link may not be submitted at all (bad scheme, private address). */
  allowed: boolean;
  /** D17: answered 200–399 within 8 s and 3 redirects. */
  reachable: boolean;
  status: number | null;
  reason: string | null;
  final_url: string | null;
}

export type CheckpointView =
  | { state: 'upcoming' }
  | { state: 'open' }
  | { state: 'submitted'; open: boolean }
  | { state: 'missed' };

/** R4.submit.status: how a checkpoint looks to the team right now. */
export function checkpointView(
  opensAtMs: number,
  closesAtMs: number,
  atMs: number,
  versions: number
): CheckpointView {
  const open = atMs >= opensAtMs && atMs < closesAtMs;
  if (versions > 0) return { state: 'submitted', open };
  if (atMs < opensAtMs) return { state: 'upcoming' };
  return open ? { state: 'open' } : { state: 'missed' };
}

/** The confirmation before Submit (R4.submit.up-to-three). */
export function submitConfirmText(alreadySubmitted: number): string {
  const left = MAX_SUBMISSIONS - alreadySubmitted - 1;
  const after =
    left === 0
      ? 'This is your last submission for this checkpoint.'
      : `After this you have ${left} more submission${left === 1 ? '' : 's'}.`;
  return `${after} Only your latest submission is judged, and submitting again resets its time for Speed Points.`;
}
