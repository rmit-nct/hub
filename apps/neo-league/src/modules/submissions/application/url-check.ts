import { isPrivateAddress, type UrlCheck } from '../domain';

/** The outside world the demo-link check needs; the real one is in infrastructure. */
export interface UrlCheckDeps {
  /** IP addresses of a host name; throws when it does not exist. */
  resolve(host: string): Promise<string[]>;
  /**
   * One request without following redirects, connecting only to a public
   * address resolved at connect time (throws 'private' otherwise, so a DNS
   * answer cannot change between the check and the connection); throws
   * 'timeout' after the shared deadline.
   */
  request(url: string): Promise<{ status: number; location: string | null }>;
}

const MAX_REDIRECTS = 3;

const result = (
  allowed: boolean,
  reachable: boolean,
  reason: string | null,
  status: number | null = null,
  finalUrl: string | null = null
): UrlCheck => ({ allowed, reachable, status, reason, final_url: finalUrl });

/**
 * D17: http/https only; private, loopback and link-local addresses refused
 * before connecting, at every hop; at most 3 redirects within the deadline;
 * reachable when the final answer is 200–399.
 */
export async function checkDemoUrl(
  raw: string,
  deps: UrlCheckDeps
): Promise<UrlCheck> {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return result(false, false, 'This is not a web address.');
  }
  for (let hop = 0; ; hop++) {
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return result(false, false, 'Only http and https links are allowed.');
    }
    if (url.username || url.password) {
      return result(
        false,
        false,
        'Links with a user name or password are not allowed.'
      );
    }
    const host = url.hostname.replace(/^\[|\]$/g, '');
    if (
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return result(false, false, 'This link points to a private address.');
    }
    let addresses: string[];
    try {
      addresses = /^[\d.]+$|:/.test(host) ? [host] : await deps.resolve(host);
    } catch {
      return result(true, false, 'This domain does not exist.');
    }
    if (addresses.length === 0 || addresses.some(isPrivateAddress)) {
      return result(false, false, 'This link points to a private address.');
    }
    let answer: { status: number; location: string | null };
    try {
      answer = await deps.request(url.toString());
    } catch (e) {
      const message = e instanceof Error ? e.message : '';
      if (message === 'private') {
        return result(false, false, 'This link points to a private address.');
      }
      return result(
        true,
        false,
        message === 'timeout'
          ? 'No answer within 8 seconds.'
          : 'Could not connect to this address.'
      );
    }
    const { status, location } = answer;
    if (status >= 300 && status < 400 && location) {
      if (hop >= MAX_REDIRECTS) {
        return result(
          true,
          false,
          'More than 3 redirects.',
          status,
          url.toString()
        );
      }
      try {
        url = new URL(location, url);
      } catch {
        return result(
          true,
          false,
          'The redirect goes nowhere.',
          status,
          url.toString()
        );
      }
      continue;
    }
    const ok = status >= 200 && status < 400;
    return result(
      true,
      ok,
      ok ? null : `The site answered ${status}.`,
      status,
      url.toString()
    );
  }
}
