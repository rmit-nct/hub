import { describe, expect, it, vi } from 'vitest';

vi.mock('../infrastructure/repository', () => ({}));
const { homePath } = await import('../application/queries');

const base = {
  userId: 'u',
  email: 'x@gmail.com',
  profile: null,
  roles: [] as ('admin' | 'judge')[],
};

describe('homePath', () => {
  it('[R1.staff.invite-by-email] each kind of user lands on its own page, so staff never loop between pages', () => {
    expect(homePath({ ...base, roles: ['admin'] })).toBe('/admin');
    expect(homePath({ ...base, roles: ['judge'] })).toBe('/judge');
    expect(homePath({ ...base, roles: ['admin', 'judge'] })).toBe('/admin');
    expect(homePath(base)).toBe('/profile');
  });

  it('[R1.profile.required-before-anything] a participant goes to the team page only once the profile exists', () => {
    expect(homePath({ ...base, profile: {} as never })).toBe('/team');
  });
});
