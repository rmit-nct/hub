import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  autoRegisterNotice,
  canTransferCaptain,
  dissolveWarning,
  inviteCodeSchema,
  losesSlotIfSomeoneLeaves,
  teamNameSchema,
} from '../domain';

describe('teams domain', () => {
  it('[R1.team.create] team names are trimmed and must be 3–40 characters', () => {
    expect(teamNameSchema.parse('  Neo   Coders ')).toBe('Neo Coders');
    expect(teamNameSchema.safeParse('AB').success).toBe(false);
    expect(teamNameSchema.safeParse('x'.repeat(41)).success).toBe(false);
  });

  it('[R1.team.join-by-code] codes are case-insensitive and never contain 0/O/1/I/L', () => {
    expect(inviteCodeSchema.parse(' neo-7kq2m9xh ')).toBe('NEO-7KQ2M9XH');
    expect(inviteCodeSchema.safeParse('NEO-7KQ2').success).toBe(false);
    fc.assert(
      fc.property(fc.constantFrom('0', 'O', '1', 'I', 'L'), (bad) => {
        expect(inviteCodeSchema.safeParse(`NEO-7K${bad}2M9XH`).success).toBe(
          false
        );
      })
    );
  });

  it('[R1.team.drop-below-3] only a registered team of 3 is warned that it will lose its slot', () => {
    expect(losesSlotIfSomeoneLeaves('registered', 3)).toBe(true);
    expect(losesSlotIfSomeoneLeaves('registered', 4)).toBe(false);
    expect(losesSlotIfSomeoneLeaves('forming', 3)).toBe(false);
  });

  it('[R1.team.captain-leaves-dissolves] the dialog lists the members who will be removed', () => {
    const text = dissolveWarning(['Bao', 'Chi']);
    expect(text).toContain('dissolves the whole team');
    expect(text).toContain('Bao, Chi');
  });

  it('[R1.team.auto-register-notice] forming teams are told about automatic registration and the commitment', () => {
    const text = autoRegisterNotice('Sun, 4 Apr 2027, 23:59 (Vietnam time)');
    expect(text).toContain('registered automatically');
    expect(text).toContain('17 April 2027');
    expect(text).toContain('withdraw on the platform by 12 April');
    expect(text).toContain('Commit now to secure a slot');
  });

  it('[R1.team.transfer-captain] hand-over needs another member and an active team', () => {
    expect(canTransferCaptain('forming', 2)).toBe(true);
    expect(canTransferCaptain('registered', 1)).toBe(false);
    expect(canTransferCaptain('withdrawn', 3)).toBe(false);
  });
});
