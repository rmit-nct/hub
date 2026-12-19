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
