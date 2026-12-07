export const ALLOCATION_FX_DISCLOSURE = 'Converted at the rate on the date of each allocation. Missing historical rates remain in the recorded currency.';
export const RECEIVED_STATUSES = ['completed', 'succeeded', 'success', 'received'];
/** financial_transactions types counted as spending. beneficiary_support mirrors sponsorship receipts (money in), so it is never spending. */
export const SPENDING_TRANSACTION_TYPES = ['expense'];
export const EXCLUDED_ALLOCATION_STATUSES = ['cancelled', 'redirected'];
export const DONOR_MONEY_DEFINITIONS = {
  committed: 'Pledged by this donor.',
  received: 'Money that actually arrived: received donations plus recorded sponsorship receipts, without counting linked donations twice.',
  allocated: 'Money assigned to a programme, project or child through the allocation engine.',
  spent: 'Money and goods actually paid out or handed over: recorded expenses and activity deliveries for that child, programme or project.',
  balance: 'Allocated minus spent.',
} as const;
export interface DonorTransaction { amount: number | string; currency: string; fx_snapshot?: Record<string, number> | null }
export function transactionValue(row: DonorTransaction, target: string): number | null {
  if (row.currency.toUpperCase() === target.toUpperCase()) return Number(row.amount);
  const rate = Number(row.fx_snapshot?.[target.toUpperCase()]);
  return rate > 0 ? Number(row.amount) * rate : null;
}
export function transactionTotal(rows: DonorTransaction[], target: string) {
  const groups = new Map<string, { amount: number; missing: boolean }>();
  for (const row of rows) {
    if (!Number(row.amount)) continue;
    const converted = transactionValue(row, target);
    const code = (converted === null ? row.currency : target).toUpperCase();
    const previous = groups.get(code) || { amount: 0, missing: false };
    groups.set(code, { amount: previous.amount + (converted ?? Number(row.amount)), missing: previous.missing || converted === null });
  }
  return [...groups].map(([code, group]) => `${money(group.amount, code)}${group.missing ? ' · stored FX unavailable' : ''}`).join(' + ') || money(0, target);
}
export function receivedRows(donations: any[], receipts: any[]): DonorTransaction[] {
  const received = donations.filter(receivedContribution);
  const ids = new Set(received.map(d => d.id));
  return [...received, ...receipts.filter(r => !r.donation_id || !ids.has(r.donation_id)).map(r => ({ amount: r.amount_received || 0, currency: r.currency, fx_snapshot: r.fx_snapshot }))];
}
export interface CapturedAllocation {
  amount_base: number | string; base_currency: string; amount_native: number | string;
  native_currency: string; fx_rate: number | string; fx_at?: string; allocated_at?: string;
  fx_snapshot?: Record<string, number>; status?: string;
}
export function allocationValue(a: CapturedAllocation, target: string): number | null {
  const code = target.toUpperCase();
  if (code === a.native_currency?.toUpperCase()) return Number(a.amount_native);
  if (code === a.base_currency?.toUpperCase()) return Number(a.amount_base);
  const rate = Number(a.fx_snapshot?.[code]);
  return rate > 0 ? Number(a.amount_base) * rate : null;
}
export function money(amount: number, currency: string) {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(amount);
}
export function allocationMoney(a: CapturedAllocation, target: string) {
  const value = allocationValue(a, target);
  return value === null ? `${money(Number(a.amount_native), a.native_currency)} · historical FX unavailable` : money(value, target);
}
export function allocationTotal(rows: CapturedAllocation[], target: string) {
  const totals = new Map<string, number>();
  rows.filter(a => !EXCLUDED_ALLOCATION_STATUSES.includes((a.status || '').toLowerCase())).forEach(a => {
    const converted = allocationValue(a, target);
    const code = converted === null ? a.native_currency : target;
    totals.set(code, (totals.get(code) || 0) + (converted ?? Number(a.amount_native)));
  });
  return [...totals].map(([c, v]) => `${money(v, c)}${c.toUpperCase() !== target.toUpperCase() ? ' · stored FX unavailable' : ''}`).join(' + ') || money(0, target);
}
export function receivedContribution(d: { amount: number | string; status: string }) {
  return Number(d.amount) > 0 && RECEIVED_STATUSES.includes(d.status.toLowerCase());
}
export function contactBirthdayAllowed(dob: string | null, consent: boolean, enabled: boolean) {
  return enabled && consent && !!dob && !Number.isNaN(new Date(dob).getTime());
}
export function sponsorDocumentAllowed(type: string | null, sensitive = false, consentType = false) {
  return !!type && !sensitive && !consentType && !/(consent|medical|health|intake|assessment|national_id|birth_cert|safeguard|legal|case)/i.test(type);
}