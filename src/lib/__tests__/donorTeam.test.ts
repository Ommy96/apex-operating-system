import { describe, it, expect } from 'vitest';
import { DONOR_ROLE_MATRIX, lastOwnerBlocked } from '../donorTeam';
const owner = { id: 'o', role: 'OWNER', status: 'active' };
describe('donor team role rules', () => {
  it('finance sees money but no child profiles', () => { expect(DONOR_ROLE_MATRIX.finance.money).toBe(true); expect(DONOR_ROLE_MATRIX.finance.children).toBe(false); });
  it('finance sees only an impact summary', () => expect(DONOR_ROLE_MATRIX.finance.impact).toBe(false));
  it('programme sees children and only a money summary', () => { expect(DONOR_ROLE_MATRIX.programme.children).toBe(true); expect(DONOR_ROLE_MATRIX.programme.money).toBe(false); expect(DONOR_ROLE_MATRIX.programme.money_summary).toBe(true); });
  it('viewer cannot open My beneficiaries or money', () => { expect(DONOR_ROLE_MATRIX.viewer.children).toBe(false); expect(DONOR_ROLE_MATRIX.viewer.money_summary).toBe(false); });
  it('only owners manage members', () => expect(Object.entries(DONOR_ROLE_MATRIX).filter(([, r]) => r.team).map(([k]) => k)).toEqual(['owner']));
  it('the last owner cannot be removed', () => expect(lastOwnerBlocked([owner], 'o', 'owner', true)).toBe(true));
  it('the last owner cannot be demoted', () => expect(lastOwnerBlocked([owner], 'o', 'viewer', false)).toBe(true));
  it('an owner can leave when another owner remains', () => expect(lastOwnerBlocked([owner, { id: 'p', role: 'owner', status: 'active' }], 'o', 'owner', true)).toBe(false));
  it('a removed second owner does not count', () => expect(lastOwnerBlocked([owner, { id: 'p', role: 'owner', status: 'removed' }], 'o', 'owner', true)).toBe(true));
});
