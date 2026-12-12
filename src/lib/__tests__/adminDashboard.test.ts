import { describe, expect, it } from 'vitest';
import { beneficiaryFacts, dashboardFunding, dashboardAttention, groupedFundingActivity, openWork, pendingMilestone, pendingReport, plural, programmeFunding, type AttentionFacts, type FundingDonation, type FundingReceipt } from '@/lib/adminDashboard';
const today = new Date('2026-12-10T12:00:00Z');
const receipt = (overrides: Partial<FundingReceipt> = {}): FundingReceipt => ({ id: 'r', amount_received: 60000, currency: 'KES', donation_id: null, program_id: 'education', beneficiary_id: 'b', donor_name: 'NSP-AID', created_at: '2026-12-05', donation_date: '2026-12-05', ...overrides });
const donation = (overrides: Partial<FundingDonation> = {}): FundingDonation => ({ id: 'd', amount: 105000, currency: 'KES', status: 'Completed', donor_name: 'NSP-AID', created_at: '2026-12-01', completed_at: '2026-12-01', ...overrides });
const attention: AttentionFacts = { overdueTasks: 0, overdueMilestones: 0, reportsDue: 0, complaints: 0, safeguarding: 0, withoutDob: 0, duplicates: 0, missingConsent: 0, indicatorCount: 1, required: 100, received: 100, currency: 'KES', manageIndicators: true, editBeneficiaries: true, viewFinancials: true, viewQuality: true };
describe('admin dashboard truth rules', () => {
  it('uses active status, not lifecycle, for the headline and every demographic total', () => {
    const facts = beneficiaryFacts([
      { id: 'a', status: 'Active', gender: 'Female', date_of_birth: null, county: 'Nairobi', created_at: '2026-12-02' },
      { id: 'b', status: ' active ', gender: 'Male', date_of_birth: '2010-01-01', county: 'Nairobi ', created_at: '2026-11-01' },
      { id: 'c', status: 'paused', gender: 'Female', date_of_birth: null, county: 'Nairobi', created_at: '2026-12-03' },
    ], today);
    expect(facts.active).toBe(2); expect(facts.total).toBe(3);
    expect(facts.gender.female + facts.gender.male + facts.gender.other).toBe(facts.active);
    expect(facts.withoutDob).toBe(1); expect(facts.newThisMonth).toBe(2);
  });
  it('groups trimmed and case-insensitive county variants without changing the records', () => {
    const rows = ['Nairobi', 'Nairobi ', 'NAIROBI'].map((county, i) => ({ id: String(i), status: 'active', gender: null, date_of_birth: null, county, created_at: '2026-01-01' }));
    const f = beneficiaryFacts(rows, today);
    expect(f.counties).toHaveLength(1); expect(f.counties[0].count).toBe(3); expect(rows[1].county).toBe('Nairobi ');
  });
  it('received and activity both count only positive received money, not unpaid relationships', () => {
    const receipts = [receipt({ amount_received: 45000 }), receipt({ id: 'second', amount_received: 60000 }), receipt({ id: 'unpaid', amount_received: null })];
    expect(dashboardFunding([], receipts, 'KES').received).toBe(105000);
    expect(groupedFundingActivity([], receipts)[0].count).toBe(2);
  });
  it('does not count a linked donation twice in received or activity', () => {
    expect(dashboardFunding([donation()], [receipt({ donation_id: 'd' })], 'KES').received).toBe(105000);
    expect(groupedFundingActivity([donation()], [receipt({ donation_id: 'd' })])[0].count).toBe(1);
  });
  it('does not invent FX for non-base receipts', () => {
    const f = dashboardFunding([], [receipt({ currency: 'NOK' })], 'KES');
    expect(f.received).toBe(0); expect(f.unavailable).toEqual(['NOK']);
  });
  it('programme received uses scoped receipts, not the entire linked portfolio gift', () => {
    const f = programmeFunding('education', [donation()], [receipt({ donation_id: 'd' })], [], [], 'KES');
    expect(f.received).toBe(60000);
  });
  it('spending excludes receipt mirrors and includes valued deliveries', () => {
    const f = programmeFunding('education', [], [], [], [
      { program_id: 'education', amount: 105000, currency: 'KES', transaction_type: 'beneficiary_support' },
      { program_id: 'education', amount: 1000, currency: 'KES', transaction_type: 'expense' },
    ], 'KES', [{ program_id: 'education', monetary_value: 500, currency: 'KES' }]);
    expect(f.spent).toBe(1500);
  });
  it('shows sponsorship attention strictly below 50 percent', () => {
    expect(dashboardAttention({ ...attention, received: 49 }).some(s => s.id === 'coverage')).toBe(true);
    expect(dashboardAttention({ ...attention, received: 50 }).some(s => s.id === 'coverage')).toBe(false);
  });
  it('uses one complete attention list, including missing DOB, duplicates and setup', () => {
    const signals = dashboardAttention({ ...attention, withoutDob: 360, duplicates: 2, indicatorCount: 0 });
    expect(signals.map(s => s.id)).toEqual(['dob', 'duplicates', 'indicators']);
    expect(signals.find(s => s.id === 'dob')?.count).toBe(360);
    expect(signals.find(s => s.id === 'dob')?.title).toBe('beneficiaries have no date of birth');
  });
  it('shows a coverage warning without a stray count and pluralises one case', () => {
    const signals = dashboardAttention({ ...attention, received: 20 });
    expect(signals.find(s => s.id === 'coverage')?.count).toBeNull();
    expect(plural(0, 'case')).toBe('cases'); expect(plural(1, 'case')).toBe('case');
  });
  it('identifies the consent-record source without repeating the count in its text', () => {
    const signal = dashboardAttention({ ...attention, missingConsent: 857 }).find(s => s.id === 'consent');
    expect(signal?.count).toBe(857); expect(signal?.title).toBe('active beneficiaries without a current consent record');
  });
  it('hides setup and correction items users cannot act on', () => {
    const signals = dashboardAttention({ ...attention, indicatorCount: 0, withoutDob: 360, manageIndicators: false, editBeneficiaries: false, viewQuality: false, missingConsent: 10, duplicates: 2 });
    expect(signals).toEqual([]);
  });
  it('zero required funding does not manufacture a coverage warning', () => {
    expect(dashboardAttention({ ...attention, required: 0, received: 0 })).toEqual([]);
  });
  it('closed cases and completed milestones/reports are not open work', () => {
    expect(openWork('Resolved')).toBe(false); expect(openWork('open')).toBe(true);
    expect(pendingMilestone('Cancelled')).toBe(false); expect(pendingReport('Approved')).toBe(false);
  });
});
