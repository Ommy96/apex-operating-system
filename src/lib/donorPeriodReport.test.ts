import { describe, it, expect } from 'vitest';
import { balanceValue, cell, NONE_IN_PERIOD, NOT_TRACKED, reportFileName, spendingByPurpose, tileValue } from './donorPeriodReport';

const P = { start: '2026-09-01', end: '2026-12-31' };
const r = (date: string, amount: number, currency = 'KES') => ({ date, amount, currency, fx_snapshot: null });

describe('donor period report rules', () => {
  it('says not tracked when no records exist, never zero', () => expect(tileValue([], 'KES', P)).toBe(NOT_TRACKED));
  it('says none in this period when records fall outside it', () => expect(tileValue([r('2026-01-05', 100)], 'KES', P)).toBe(NONE_IN_PERIOD));
  it('changes with the period while all time stays the same', () => {
    const rows = [r('2026-01-05', 100), r('2026-10-01', 50)];
    expect(tileValue(rows, 'KES', P)).toContain('50');
    expect(tileValue(rows, 'KES', { start: '2026-01-01', end: '2026-02-01' })).toContain('100');
    expect(tileValue(rows, 'KES')).toContain('150');
  });
  it('keeps a row without a stored rate in its own currency', () => expect(tileValue([r('2026-10-01', 10, 'NOK')], 'KES', P)).toMatch(/NOK/));
  it('computes balance as allocated minus spent for a child', () => {
    const alloc = [{ date: '2026-10-01', amount_native: 300, native_currency: 'KES', amount_base: 300, base_currency: 'KES', fx_rate: 1 }];
    expect(balanceValue(alloc, [r('2026-10-02', 100)], 'child', 'KES', P)).toContain('200');
  });
  it('does not compute a balance against programme-wide spending', () =>
    expect(balanceValue([{ date: '2026-10-01', amount_native: 1, native_currency: 'KES', amount_base: 1, base_currency: 'KES', fx_rate: 1 }], [], 'programme_wide', 'KES', P)).toBe(NOT_TRACKED));
  it('groups spending in the period by purpose', () => {
    const g = spendingByPurpose([{ ...r('2026-10-01', 40), purpose: 'Food', source: 'delivery' }, { ...r('2025-10-01', 99), purpose: 'Food', source: 'delivery' }, { ...r('2026-11-01', 60), purpose: 'School fees', source: 'expense' }], 'KES', P);
    expect(g.map((x) => [x.purpose, x.lines.length])).toEqual([['Food', 1], ['School fees', 1]]);
  });
  it('shows suppressed small groups as <5', () => expect(cell(null)).toBe('<5'));
  it('names the file Full_Name_Sponsorship_Report_start_end', () => expect(reportFileName('Stacy Akinyi', P.start, P.end)).toBe('Stacy_Akinyi_Sponsorship_Report_2026-09-01_2026-12-31.pdf'));
});
