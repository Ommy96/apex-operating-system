import { describe, expect, it } from 'vitest';
import { shouldRedirectToRegistration } from '../organizationRouting';

const base = { hasUser: true, orgResolved: true, error: null, membershipCount: 0, isSuperAdmin: false, hasPendingInvitation: false };

describe('organisation registration routing', () => {
  it('sends a resolved user with no memberships to registration', () => {
    expect(shouldRedirectToRegistration(base)).toBe(true);
  });
  it.each([
    { override: { orgResolved: false }, reason: 'organisation data is still loading' },
    { override: { error: 'network failed' }, reason: 'organisation loading failed' },
    { override: { membershipCount: 1 }, reason: 'a membership exists' },
    { override: { isSuperAdmin: true }, reason: 'the user is a super admin' },
    { override: { hasPendingInvitation: true }, reason: 'an invitation is pending' },
    { override: { hasUser: false }, reason: 'there is no authenticated user' },
  ])('does not redirect when $reason', ({ override }) => {
    expect(shouldRedirectToRegistration({ ...base, ...override })).toBe(false);
  });
});
