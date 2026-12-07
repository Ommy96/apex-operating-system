import { money } from '@/lib/donorMoney';

/** Donor account types that get the institutional (programme-led) dashboard. */
export const INSTITUTIONAL_DONOR_TYPES = ['institution', 'church', 'corporate', 'government'] as const;
export const SPONSOR_DONOR_TYPES = ['individual', 'family'] as const;
export const OVERVIEW_TAB = { OVERVIEW: 'overview', CHILDREN: 'beneficiaries', REPORTS: 'reports', FEED: 'feed', MONEY: 'money' } as const;
export const REPORT_PACK_STATUS = { PUBLISHED: 'published', SENT: 'sent', DELIVERED: 'delivered' } as const;

export function isInstitutionalDonor(type: string | null | undefined): boolean {
  const t = (type || '').toLowerCase();
  return (INSTITUTIONAL_DONOR_TYPES as readonly string[]).includes(t);
}

export interface MoneyPart { currency: string; amount: number }
export interface OverviewProgramme {
  id: string; name: string; description: string | null; children: number;
  last_update: string | null; received: MoneyPart[] | null; allocated: MoneyPart[] | null;
}
export interface DonorOverview {
  year: number; minimum_cell: number; money_visible: boolean; children: number;
  programmes: OverviewProgramme[]; visits: number; attendance: number | null; attendance_children: number;
  reach: { area: string; children: number }[]; reach_other: number | null; reach_hidden: boolean;
  badges: Record<string, boolean | string | null>;
  reports: { id: string; title: string; status: string | null; period_end: string | null }[];
}

export interface HeroClause { key: string; text: string; tab: string }

/** Builds the hero sentence clauses; any clause whose data does not exist is left out (never an unexplained zero). */
export function heroClauses(o: DonorOverview | null | undefined): HeroClause[] {
  if (!o) return [];
  const out: HeroClause[] = [];
  if (o.children > 0) {
    const p = o.programmes.length;
    out.push({ key: 'children', tab: OVERVIEW_TAB.CHILDREN,
      text: `${o.children.toLocaleString()} ${o.children === 1 ? 'child' : 'children'} supported${p > 0 ? ` across ${p} ${p === 1 ? 'programme' : 'programmes'}` : ''}` });
  }
  if (o.visits > 0) out.push({ key: 'visits', tab: OVERVIEW_TAB.FEED, text: `${o.visits.toLocaleString()} home and school ${o.visits === 1 ? 'visit' : 'visits'}` });
  if (o.attendance != null) out.push({ key: 'attendance', tab: OVERVIEW_TAB.FEED, text: `${o.attendance}% school attendance` });
  return out;
}

/** Child count shown on a programme card; small groups are shown as a band, not an exact number. */
export function programmeChildrenLabel(n: number, minimum = 5): string {
  if (n <= 0) return 'No children linked yet';
  if (n < minimum) return `Fewer than ${minimum} children`;
  return `${n.toLocaleString()} children reached`;
}

/** Sums per currency; never adds different currencies together. */
export function moneyParts(parts: MoneyPart[] | null | undefined): string | null {
  const rows = (parts || []).filter((p) => Number(p.amount) > 0);
  if (!rows.length) return null;
  return rows.map((p) => money(Number(p.amount), p.currency)).join(' + ');
}

/** Relative shading 0..1 for reach tiles. */
export function reachShade(n: number, max: number): number {
  if (!max || n <= 0) return 0;
  return Math.max(0.15, Math.min(1, n / max));
}
