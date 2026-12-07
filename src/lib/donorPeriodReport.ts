import { allocationValue, money, transactionValue, type CapturedAllocation, type DonorTransaction } from './donorMoney';

/** Shape returned by get_donor_period_report (already role-, sponsorship- and consent-checked on the server). */
export interface MoneyRow extends DonorTransaction { date: string | null }
export interface SpentRow extends MoneyRow { purpose: string; label?: string | null; quantity?: number | null; unit?: string | null; source: string }
export interface AllocRow extends CapturedAllocation { date: string | null }
export interface PeriodReport {
  organization: { name: string; logo_url: string | null };
  donor_name: string | null; role: string; scope: 'portfolio' | 'programme' | 'beneficiary';
  period: { start: string; end: string }; minimum_cell: number;
  sections: { money: boolean; line_items: boolean; impact: boolean };
  money?: { received: MoneyRow[]; allocated: AllocRow[]; spent: SpentRow[]; spent_basis: 'child' | 'programme_wide' };
  subject?: { id: string; consented: boolean; name: string | null; first_name: string | null; photo_path: string | null };
  programmes?: any[]; services?: any; education?: any; needs?: any; shared?: any;
  reach?: any; activities?: any; results?: any[]; stories?: any[]; updates_count?: number;
  programme_money?: { id: string; received: MoneyRow[]; allocated: AllocRow[]; spent: MoneyRow[] }[];
}

export const REPORT_SCOPE = { PORTFOLIO: 'portfolio', PROGRAMME: 'programme', BENEFICIARY: 'beneficiary' } as const;
export const NOT_TRACKED = 'Not tracked yet';
export const NONE_IN_PERIOD = 'None in this period';

export const inPeriod = (date: string | null | undefined, start: string, end: string) => !!date && date.slice(0, 10) >= start && date.slice(0, 10) <= end;

/** Totals per currency; rows without a stored rate stay in their own currency instead of being guessed. */
export function totalsOf(rows: (MoneyRow | AllocRow)[], target: string, period?: { start: string; end: string }) {
  const out = new Map<string, number>();
  for (const r of rows) {
    if (period && !inPeriod(r.date, period.start, period.end)) continue;
    const isAlloc = 'amount_base' in r;
    const raw = isAlloc ? Number((r as AllocRow).amount_native) : Number((r as MoneyRow).amount);
    if (!raw) continue;
    const v = isAlloc ? allocationValue(r as AllocRow, target) : transactionValue(r as MoneyRow, target);
    const code = (v === null ? (isAlloc ? (r as AllocRow).native_currency : (r as MoneyRow).currency) : target).toUpperCase();
    out.set(code, (out.get(code) || 0) + (v ?? raw));
  }
  return out;
}
export const formatTotals = (t: Map<string, number>) => [...t].map(([c, v]) => money(v, c)).join(' + ');

/** A tile value: "Not tracked yet" with no records ever, "None in this period" when only the period is empty, never an invented 0. */
export function tileValue(rows: (MoneyRow | AllocRow)[], target: string, period?: { start: string; end: string }): string {
  if (!rows.length) return NOT_TRACKED;
  const t = totalsOf(rows, target, period);
  return t.size ? formatTotals(t) : NONE_IN_PERIOD;
}

/** Allocated minus spent, only when both are recorded, attributable to this donor and in one currency. */
export function balanceValue(alloc: AllocRow[], spent: MoneyRow[], basis: string, target: string, period?: { start: string; end: string }): string {
  if (basis !== 'child' || !alloc.length) return NOT_TRACKED;
  const a = totalsOf(alloc, target, period); const s = totalsOf(spent, target, period);
  const codes = new Set([...a.keys(), ...s.keys()]);
  if (codes.size === 0) return NONE_IN_PERIOD;
  if (codes.size > 1) return 'Mixed currencies';
  const code = [...codes][0];
  return money((a.get(code) || 0) - (s.get(code) || 0), code);
}

export interface PurposeGroup { purpose: string; total: Map<string, number>; lines: SpentRow[] }
export function spendingByPurpose(rows: SpentRow[], target: string, period: { start: string; end: string }): PurposeGroup[] {
  const groups = new Map<string, SpentRow[]>();
  rows.filter((r) => inPeriod(r.date, period.start, period.end)).forEach((r) => groups.set(r.purpose, [...(groups.get(r.purpose) || []), r]));
  return [...groups].map(([purpose, lines]) => ({ purpose, lines, total: totalsOf(lines.filter((l) => Number(l.amount) > 0), target) }))
    .sort((a, b) => a.purpose.localeCompare(b.purpose));
}

/** "12 food packs" for in-kind lines. */
export const inKind = (r: SpentRow) => (r.quantity ? `${Number(r.quantity).toLocaleString()} ${r.unit || 'items'}` : null);
/** Small cells arrive as null from the server. */
export const cell = (n: number | null | undefined) => (n == null ? '<5' : n.toLocaleString());

export function reportFileName(name: string, start: string, end: string) {
  const base = (name || 'Report').trim().replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_|_$/g, '');
  return `${base}_Sponsorship_Report_${start}_${end}.pdf`;
}
