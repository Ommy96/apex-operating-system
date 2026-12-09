import { format, startOfYear, startOfMonth, addMonths, endOfMonth } from 'date-fns';
import { sameValue } from './donorTeam';
import { inPeriod, totalsOf, type PeriodReport } from './donorPeriodReport';

export const LANDING_PERIOD = { YEAR: 'year', TERM: 'term', ALL: 'all' } as const;
export const LANDING_TAB = { OVERVIEW: 'overview', CHILDREN: 'beneficiaries', PROGRAMMES: 'programmes', MONEY: 'money', STORIES: 'stories', REPORTS: 'reports', DOCUMENTS: 'documents', TEAM: 'team' } as const;
export const STORY_FILTER = { ALL: 'all', STORIES: 'stories', VISITS: 'visits', UPDATES: 'updates' } as const;
export const REQUEST_STATUS = { REQUESTED: 'requested', APPROVED: 'approved', SCHEDULED: 'scheduled', CONDUCTED: 'conducted', COMPLETED: 'completed', DECLINED: 'declined' } as const;
export const REQUEST_LABELS: Record<string, string> = { requested: 'Submitted', approved: 'In review', scheduled: 'Assigned', conducted: 'In review', completed: 'Completed', declined: 'Declined' };
export const VISIT_UPDATE_TYPES = ['home_visit', 'school_visit', 'visit', 'visit_report'] as const;
export type LandingPeriod = typeof LANDING_PERIOD[keyof typeof LANDING_PERIOD];
export function canonicalDonorTab(tab: string) {
  const old: Record<string, string> = { allocations: LANDING_TAB.MONEY, feed: LANDING_TAB.STORIES, impact: LANDING_TAB.STORIES, visits: LANDING_TAB.STORIES, children: LANDING_TAB.CHILDREN };
  return old[tab.toLowerCase()] || tab.toLowerCase() || LANDING_TAB.OVERVIEW;
}
export function landingDates(period: LandingPeriod, now: Date, termMonths: number | null) {
  const term = termMonths && Number.isInteger(termMonths) && termMonths >= 1 && termMonths <= 12 ? termMonths : null;
  const start = sameValue(period, LANDING_PERIOD.ALL) ? '1900-01-01' : sameValue(period, LANDING_PERIOD.TERM) && term
    ? format(new Date(now.getFullYear(), Math.floor(now.getMonth() / term) * term, 1), 'yyyy-MM-dd')
    : format(startOfYear(now), 'yyyy-MM-dd');
  return { start, end: format(now, 'yyyy-MM-dd'), termAvailable: !!term };
}
export const thisMonth = (date: string, now: Date) => inPeriod(date, format(startOfMonth(now), 'yyyy-MM-dd'), format(endOfMonth(now), 'yyyy-MM-dd'));
export function isNewItem(date: string | null | undefined, previous: string | null | undefined) {
  return !!date && !!previous && new Date(date).getTime() > new Date(previous).getTime();
}
export function programmeOrder<T extends { id: string; children: number }>(programmes: T[], report: PeriodReport | undefined, currency: string, period: { start: string; end: string }) {
  const received = (id: string) => {
    const totals = totalsOf(report?.programme_money?.find(p => p.id === id)?.received || [], currency, period);
    // Unknown FX is not guessed or compared across currencies.
    return totals.get(currency.toUpperCase()) || 0;
  };
  return [...programmes].sort((a, b) => b.children - a.children || received(b.id) - received(a.id) || a.id.localeCompare(b.id));
}
export function nextTermEnd(now: Date, months: number) {
  return format(endOfMonth(addMonths(new Date(now.getFullYear(), Math.floor(now.getMonth() / months) * months, 1), months - 1)), 'yyyy-MM-dd');
}
