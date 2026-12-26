import { describe, expect, it } from 'vitest';
import { emailLabel } from '../domain';

describe('emails', () => {
  it('[R9.notify.outbox] admins see failed emails by name', () => {
    expect(emailLabel('checkin_reminder')).toBe('Check-in reminder');
    expect(emailLabel('team_withdrawn')).toBe('Team withdrawn');
    expect(emailLabel('other')).toBe('other');
  });
});
