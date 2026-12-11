import { describe, expect, it } from 'vitest';
import { shouldRedirectToRegistration } from '../organizationRouting';

const base = { hasUser: true, orgResolved: true, error: null, membershipCount: 0, isSuperAdmin: false, hasPendingInvitation: false };

describe('organisation registration routing', () => {
  it('sends a resolved user with no memberships to registration', () => {
    expect(shouldRedirectToRegistration(base)).toBe(true);
  });
  it.each([
    [{ orgResolved: false }, 'organisation data is still loading'],
    [{ error: 'network failed' }, 'organisation loading failed'],
    [{ membershipCount: 1 }, 'a membership exists'],
    [{ isSuperAdmin: true }, 'the user is a super admin'],
    [{ hasPendingInvitation: true }, 'an invitation is pending'],
    [{ hasUser: false }, 'there is no authenticated user'],
  ])('does not redirect when %s', (override) => {
    expect(shouldRedirectToRegistration({ ...base, ...override })).toBe(false);
  });
});
