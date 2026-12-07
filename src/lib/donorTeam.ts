export const DONOR_TYPES = ['individual', 'family', 'institution', 'church', 'corporate', 'government'] as const;
export const DONOR_ROLES = ['owner', 'programme', 'finance', 'viewer'] as const;
export const DONOR_MEMBER_STATUS = { INVITED: 'invited', ACTIVE: 'active', REMOVED: 'removed' } as const;
export const DONOR_ACTIVITY = { SIGN_IN: 'sign_in', DOCUMENT_DOWNLOAD: 'document_download', REPORT_DOWNLOAD: 'report_download' } as const;
export type DonorRole = typeof DONOR_ROLES[number];
export interface DonorAccess {
  role: DonorRole; donor_type: string; mfa_required: boolean; mfa_satisfied: boolean;
  children: boolean; money: boolean; money_summary: boolean; impact: boolean; team: boolean;
}
export const sameValue = (a: string | null | undefined, b: string) => (a || '').toLowerCase() === b.toLowerCase();
/** Mirrors app_private.donor_allowed; the database remains the authority. */
export const DONOR_ROLE_MATRIX: Record<DonorRole, Pick<DonorAccess, 'impact' | 'children' | 'money' | 'money_summary' | 'team'>> = {
  owner: { impact: true, children: true, money: true, money_summary: true, team: true },
  programme: { impact: true, children: true, money: false, money_summary: true, team: false },
  finance: { impact: false, children: false, money: true, money_summary: true, team: false },
  viewer: { impact: true, children: false, money: false, money_summary: false, team: false },
};
export function lastOwnerBlocked(members: { id: string; role: string; status: string }[], memberId: string, nextRole: string, remove: boolean) {
  const target = members.find(m => m.id === memberId);
  if (!target || !sameValue(target.role, 'owner') || !sameValue(target.status, DONOR_MEMBER_STATUS.ACTIVE)) return false;
  if (!remove && sameValue(nextRole, 'owner')) return false;
  return !members.some(m => m.id !== memberId && sameValue(m.role, 'owner') && sameValue(m.status, DONOR_MEMBER_STATUS.ACTIVE));
}
