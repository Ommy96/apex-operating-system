import { startOfMonth, subMonths, format } from 'date-fns';
import { summariseDemographics } from '@/lib/demographics';
import { isActiveStatus, normaliseStatus } from '@/lib/statusHelpers';
import { receivedContribution, receivedRows, transactionValue, allocationValue, EXCLUDED_ALLOCATION_STATUSES, SPENDING_TRANSACTION_TYPES } from '@/lib/donorMoney';

export const DASHBOARD_RULES = {
  coverageThreshold: 50, reportDays: 14, upcomingDays: 30,
  closedWork: ['completed', 'cancelled', 'resolved', 'closed', 'lost_to_follow_up'],
  closedReports: ['submitted', 'approved'], closedMilestones: ['completed', 'cancelled'],
  pendingDuplicates: ['pending', 'unresolved'], consentActive: ['active'],
  safeguarding: ['safeguarding', 'child_protection', 'protection'],
  excludedAllocations: [...EXCLUDED_ALLOCATION_STATUSES, 'failed', 'reversed'],
  onTrack: 'on_track',
} as const;
export interface BeneficiaryFact { id: string; status: string | null; date_of_birth: string | null; gender: string | null; county: string | null; created_at: string }
export function beneficiaryFacts(rows: BeneficiaryFact[], today = new Date()) {
  const activeRows = rows.filter(r => isActiveStatus(r.status));
  const month = startOfMonth(today);
  const newThisMonth = rows.filter(r => new Date(r.created_at) >= month && new Date(r.created_at) <= today).length;
  const withoutDob = activeRows.filter(r => !r.date_of_birth).length;
  const { gender, bands } = summariseDemographics(activeRows, today);
  const counties = new Map<string, { name: string; count: number; variants: Set<string> }>();
  for (const row of activeRows) {
    const name = row.county?.trim();
    if (name) {
      const key = name.toLocaleLowerCase();
      const existing = counties.get(key) ?? { name: name.replace(/\b\w/g, c => c.toUpperCase()), count: 0, variants: new Set<string>() };
      existing.count++; existing.variants.add(row.county ?? ''); counties.set(key, existing);
    }
  }
  const spark = Array.from({ length: 6 }, (_, i) => {
    const begin = startOfMonth(subMonths(today, 5 - i));
    const end = startOfMonth(subMonths(today, 4 - i));
    return { month: format(begin, 'MMM'), count: rows.filter(r => new Date(r.created_at) >= begin && new Date(r.created_at) < end && new Date(r.created_at) <= today).length };
  });
  return { active: activeRows.length, total: rows.length, newThisMonth, withoutDob, activeRows, gender, bands, counties: [...counties.values()].sort((a,b) => b.count - a.count), spark };
}
export function openWork(status: string | null) { return !DASHBOARD_RULES.closedWork.includes(normaliseStatus(status) as typeof DASHBOARD_RULES.closedWork[number]); }
export function pendingReport(status: string | null) { return !DASHBOARD_RULES.closedReports.includes(normaliseStatus(status) as typeof DASHBOARD_RULES.closedReports[number]); }
export function pendingMilestone(status: string | null) { return !DASHBOARD_RULES.closedMilestones.includes(normaliseStatus(status) as typeof DASHBOARD_RULES.closedMilestones[number]); }
export function compactMoney(amount: number, currency: string) { return `${currency} ${new Intl.NumberFormat('en-KE', { notation: 'compact', maximumFractionDigits: 1 }).format(amount)}`; }
export function plural(n: number, singular: string, pluralForm = /[^aeiou]y$/i.test(singular) ? `${singular.slice(0, -1)}ies` : `${singular}s`) { return n === 1 ? singular : pluralForm; }
export interface FundingReceipt { id: string; amount_received: number | null; currency: string; fx_snapshot?: Record<string, number> | null; donation_id: string | null; program_id: string | null; beneficiary_id: string; donor_name: string; created_at: string; donation_date: string | null }
export interface FundingDonation { id: string; amount: number; currency: string; status: string; fx_snapshot?: Record<string, number> | null; donor_name: string; created_at: string; completed_at: string | null }
export function dashboardFunding(donations: FundingDonation[], receipts: FundingReceipt[], currency: string) {
  const rows = receivedRows(donations, receipts);
  let received = 0;
  const unavailable = new Set<string>();
  for (const row of rows) {
    if (Number(row.amount) <= 0) continue;
    const value = transactionValue(row, currency);
    if (value === null) unavailable.add(row.currency);
    else received += value;
  }
  return { received, unavailable: [...unavailable] };
}
export function programmeFunding(programId: string, donations: FundingDonation[], receipts: FundingReceipt[], allocations: any[], transactions: any[], currency: string, deliveries: any[] = []) {
  // Programme attribution follows the sponsorship receipt, not a portfolio donation's name.
  const localReceipts = receipts.filter(r => r.program_id === programId);
  const received = dashboardFunding([], localReceipts, currency);
  const allocated = allocations.filter(a => a.program_id === programId && !DASHBOARD_RULES.excludedAllocations.includes(normaliseStatus(a.status))).reduce((sum,a) => sum + (allocationValue(a, currency) ?? 0), 0);
  const spent = transactions.filter(t => t.program_id === programId && SPENDING_TRANSACTION_TYPES.includes(normaliseStatus(t.transaction_type)) && normaliseStatus(t.currency) === normaliseStatus(currency)).reduce((sum,t) => sum + Number(t.amount), 0)
    + deliveries.filter(d => d.program_id === programId && normaliseStatus(d.currency) === normaliseStatus(currency)).reduce((sum,d) => sum + Number(d.monetary_value || 0), 0);
  return { ...received, allocated, spent };
}
export interface AttentionItem { id: string; title: string; count: number | null; href: string; danger?: boolean }
export interface AttentionFacts { overdueTasks: number; overdueMilestones: number; reportsDue: number; complaints: number; safeguarding: number; withoutDob: number; duplicates: number; missingConsent: number; indicatorCount: number; required: number; received: number; currency: string; manageIndicators: boolean; editBeneficiaries: boolean; viewFinancials: boolean; viewQuality: boolean }
export function dashboardAttention(f: AttentionFacts): AttentionItem[] {
  const items: AttentionItem[] = [];
  const add = (id: string, count: number, title: string, href: string, danger = false) => { if (count > 0) items.push({ id, count, title, href, danger }); };
  add('safeguarding', f.safeguarding, `open safeguarding ${plural(f.safeguarding, 'case')}`, '/safeguarding', true);
  add('complaints', f.complaints, `open ${plural(f.complaints, 'complaint')}`, '/complaints', true);
  add('tasks', f.overdueTasks, `overdue ${plural(f.overdueTasks, 'task')}`, '/tasks', true);
  add('milestones', f.overdueMilestones, `overdue ${plural(f.overdueMilestones, 'milestone')}`, '/programs-management', true);
  add('reports', f.reportsDue, `${plural(f.reportsDue, 'report')} due within 14 days`, '/program-reports');
  const coverage = f.required > 0 ? Math.min(100, f.received / f.required * 100) : null;
  if (f.viewFinancials && coverage !== null && coverage < DASHBOARD_RULES.coverageThreshold) items.push({ id: 'coverage', count: null, title: `Sponsorship ${coverage.toFixed(1)}% covered · ${compactMoney(Math.max(0, f.required - f.received), f.currency)} gap`, href: '/financial-suite' });
  if (f.editBeneficiaries) add('dob', f.withoutDob, `${plural(f.withoutDob, 'beneficiary')} ${f.withoutDob === 1 ? 'has' : 'have'} no date of birth`, f.viewQuality ? '/me/data-quality' : '/beneficiaries');
  if (f.viewQuality) { add('duplicates', f.duplicates, `potential ${plural(f.duplicates, 'duplicate')} flagged`, '/deduplication'); add('consent', f.missingConsent, `active ${plural(f.missingConsent, 'beneficiary')} without a current consent record`, '/compliance'); }
  if (f.manageIndicators && f.indicatorCount === 0) items.push({ id: 'indicators', count: null, title: 'No indicators set up yet', href: '/me' });
  return items;
}
export function groupedFundingActivity(donations: FundingDonation[], receipts: FundingReceipt[]) {
  const received = donations.filter(receivedContribution);
  const linked = new Set(received.map(d => d.id));
  const events = [
    ...received.map(d => ({ id: d.id, donor: d.donor_name, time: d.completed_at ?? d.created_at })),
    ...receipts.filter(r => Number(r.amount_received) > 0 && (!r.donation_id || !linked.has(r.donation_id))).map(r => ({ id: r.id, donor: r.donor_name, time: r.donation_date ?? r.created_at })),
  ];
  const groups = new Map<string, { id: string; donor: string; time: string; count: number }>();
  for (const event of events) {
    const key = event.donor.trim().toLowerCase();
    const prev = groups.get(key);
    groups.set(key, { ...event, count: (prev?.count ?? 0) + 1, time: prev && prev.time > event.time ? prev.time : event.time });
  }
  return [...groups.values()].sort((a,b) => b.time.localeCompare(a.time));
}
