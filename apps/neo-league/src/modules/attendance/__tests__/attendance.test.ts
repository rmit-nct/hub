import { describe, expect, it } from 'vitest';
import {
  DETERRENT_NOTICE,
  isValidAdminReason,
  withdrawConfirmText,
} from '../domain';

describe('attendance domain', () => {
  it('[R3.withdraw.notice] registered teams see the deterrent notice, which promises no automatic penalty', () => {
    expect(DETERRENT_NOTICE).toContain(
      'may face consequences in future club events'
    );
    expect(DETERRENT_NOTICE).not.toMatch(/will be (banned|penalised|fined)/i);
  });

  it('[R3.withdraw.captain] the confirmation explains the slot is freed and who can reinstate', () => {
    const text = withdrawConfirmText('Mon, 12 Apr 2027, 23:59 (Vietnam time)');
    expect(text).toContain('slot freed');
    expect(text).toContain('Only an admin can reinstate');
  });

  it('[R3.withdraw.captain] an admin reason must be written; the captain may leave it empty', () => {
    expect(isValidAdminReason('  ')).toBe(false);
    expect(isValidAdminReason('Captain unreachable')).toBe(true);
  });
});

describe('check-in', () => {
  it('[R3.checkin.qr] the code is shown in two groups and the QR links to the scanner page', async () => {
    const { checkinLink, formatCheckinCode } = await import('../domain');
    expect(formatCheckinCode('K7Q2M9XP')).toBe('K7Q2-M9XP');
    expect(checkinLink('https://rmitneoleague.com', 'K7Q2M9XP')).toBe(
      'https://rmitneoleague.com/checkin?code=K7Q2M9XP'
    );
  });

  it('[R3.checkin.scan] the scanner gives a clear reason for every team that must not be checked in', async () => {
    const { checkinRefusal } = await import('../domain');
    expect(checkinRefusal('registered')).toBeNull();
    for (const status of [
      'withdrawn',
      'disqualified',
      'not_participating',
      'forming',
      null,
    ]) {
      expect(checkinRefusal(status)).toMatch(/\w/);
    }
    expect(checkinRefusal('withdrawn')).toContain('withdrew');
  });

  it('[R3.checkin.scan] a typed code may have a dash, spaces or lower case', async () => {
    const { normaliseCheckinCode } = await import('../domain');
    expect(normaliseCheckinCode(' k7q2-m9xp ')).toBe('K7Q2M9XP');
  });
});
