import { describe, expect, it } from 'vitest';
import { toCsv } from '@/lib/analyticsExport';
import {
  applyDashboardFilters, canGroupBy, changePct, decodeSpec, defaultSpec, encodeSpec, formatValue, groupOptions, normaliseSpec, specReady, exploreCsv,
  suggestChart, toExportRows, toServerSpec, SUPPRESSED_LABEL, type ExploreDataset, type ExploreResult,
} from '@/lib/explore';

const attendance: ExploreDataset = {
  key: 'attendance', label: 'Activity attendance', description: '', grain: 'One row per attendance record', source: 'core',
  has_date: true, has_beneficiary: true, has_programme: true, has_project: true, people_unit: 'beneficiary', row_count: 10, last_updated: null,
  fields: [{ key: 'attended', label: 'Attended', type: 'yesno' }, { key: 'activity', label: 'Activity', type: 'category' }, { key: 'notes', label: 'Notes', type: 'text' }, { key: 'score', label: 'Score', type: 'number' }],
  dimensions: [{ key: 'sex', label: 'Sex' }, { key: 'county', label: 'County' }],
};
const tasks: ExploreDataset = { ...attendance, key: 'tasks', has_date: false, has_beneficiary: false, has_programme: false, people_unit: null, dimensions: [], fields: [{ key: 'status', label: 'Status', type: 'category' }] };

const result = (over: Partial<ExploreResult> = {}): ExploreResult => ({
  dataset: { key: 'attendance', label: 'Activity attendance', grain: '' }, minimum_cell_size: 5, people_unit: 'beneficiary', truncated: false,
  period: { from: null, to: null, previous_from: null, previous_to: null }, generated_at: '', previous_cells: null, previous_total: null,
  total: { value: null, people: null, rows: null, suppressed: true },
  cells: [
    { g1: 'Female', g2: 'Kiambu', value: null, people: null, rows: null, suppressed: true },
    { g1: 'Female', g2: 'Nairobi', value: 82.5, people: 40, rows: 120, suppressed: false },
  ], ...over,
});

describe('explore: privacy on screen and in files', () => {
  it('shows a hidden cell as <5, never a number', () => {
    expect(formatValue(null, true, 'count')).toBe(SUPPRESSED_LABEL);
    expect(formatValue(3, true, 'count')).toBe('<5');
    expect(formatValue(82.5, false, 'pct_yes')).toBe('82.5%');
  });
  it('writes <5 into the CSV for a cell of 3 people', () => {
    const rows = toExportRows(result(), { g1: 'Sex', g2: 'County', measure: '% yes — Attended' }, 'pct_yes');
    expect(rows[0]).toEqual({ Sex: 'Female', County: 'Kiambu', '% yes — Attended': '<5', People: '<5' });
    const csv = toCsv(rows);
    expect(csv.split('\n')[1]).toBe('Female,Kiambu,<5,<5');
    expect(csv).toContain('Female,Nairobi,82.5,40');
  });
  it('writes a withheld total as <5 when there is no breakdown', () => {
    expect(toExportRows(result({ cells: [] }), { measure: 'Records' }, 'count')).toEqual([{ Records: '<5', People: '<5' }]);
  });
  it('does not compute a change against a hidden previous cell', () => {
    const rows = toExportRows(result({ previous_cells: [{ g1: 'Female', g2: 'Nairobi', value: null, people: null, rows: null, suppressed: true }] }), { g1: 'Sex', g2: 'County', measure: 'Rate' }, 'pct_yes');
    expect(rows[1]['Previous period']).toBe('<5');
    expect(rows[1]['Change %']).toBe('');
  });
});

describe('explore: building a question', () => {
  it('never offers free text or numbers as a breakdown', () => {
    expect(canGroupBy('text')).toBe(false);
    expect(canGroupBy('number')).toBe(false);
    expect(canGroupBy('multi')).toBe(false);
    const keys = groupOptions(attendance).map(o => o.key);
    expect(keys).toContain('d:sex');
    expect(keys).toContain('f:attended');
    expect(keys).toContain('t:month');
    expect(keys).not.toContain('f:notes');
    expect(keys).not.toContain('f:score');
  });
  it('suggests line for time, bar for one category, stacked or cross-tab for two', () => {
    expect(suggestChart([])).toBe('number');
    expect(suggestChart(['time'])).toBe('line');
    expect(suggestChart(['category'])).toBe('bar');
    expect(suggestChart(['category', 'category'], 3)).toBe('stacked');
    expect(suggestChart(['category', 'category'], 12)).toBe('heatmap');
    expect(suggestChart(['category', 'time'])).toBe('line');
  });
  it('builds "attendance rate by sex and county, this term vs last term"', () => {
    const spec = { ...defaultSpec('attendance'), measure: { type: 'pct_yes' as const, field: 'attended' }, groups: ['d:sex', 'd:county'], date_from: '2026-09-01', date_to: '2026-11-30', compare: true };
    expect(specReady(spec, attendance)).toBe(true);
    expect(toServerSpec(spec)).toEqual({ dataset: 'attendance', measure: { type: 'pct_yes', field: 'attended' }, groups: ['d:sex', 'd:county'], filters: [], date_from: '2026-09-01', date_to: '2026-11-30', program_id: null, county: null, compare: true });
  });
  it('is not ready until the measure has its field, and only compares with both dates', () => {
    expect(specReady({ ...defaultSpec('attendance'), measure: { type: 'pct_yes' } }, attendance)).toBe(false);
    expect(specReady({ ...defaultSpec('attendance'), measure: { type: 'pct_category', field: 'activity' } }, attendance)).toBe(false);
    expect(toServerSpec({ ...defaultSpec('attendance'), compare: true, date_from: '2026-01-01' }).compare).toBe(false);
  });
  it('sends only catalogue keys and values — no display keys', () => {
    expect(Object.keys(toServerSpec({ ...defaultSpec('attendance'), chart: 'bar' }))).not.toContain('chart');
  });
  it('drops fields a different dataset does not have', () => {
    const spec = { ...defaultSpec('attendance'), measure: { type: 'pct_yes' as const, field: 'attended' }, groups: ['d:sex', 't:month'], filters: [{ field: 'f:activity', op: 'eq', value: 'x' }], date_from: '2026-01-01', compare: true };
    const next = normaliseSpec(spec, tasks);
    expect(next).toMatchObject({ dataset: 'tasks', measure: { type: 'count' }, groups: [], filters: [], date_from: null, compare: false });
  });
  it('survives the address bar round trip and rejects junk', () => {
    const spec = { ...defaultSpec('attendance'), groups: ['d:sex'] };
    expect(decodeSpec(encodeSpec(spec))).toEqual(spec);
    expect(decodeSpec('not json')).toBeNull();
    expect(decodeSpec('{"sql":"select 1"}')).toBeNull();
  });
  it('computes change only from a non-zero earlier value', () => {
    expect(changePct(120, 100)).toBe(20);
    expect(changePct(5, 0)).toBeNull();
    expect(changePct(null, 10)).toBeNull();
  });
});

describe('explore: dashboard filters', () => {
  it('apply to every tile that supports them and report the ones that cannot', () => {
    const filters = { date_from: '2026-01-01', date_to: '2026-03-31', program_id: 'p1', county: 'Nairobi' };
    expect(applyDashboardFilters(defaultSpec('attendance'), filters, attendance)).toMatchObject({ spec: { date_from: '2026-01-01', date_to: '2026-03-31', program_id: 'p1', county: 'Nairobi' }, skipped: [] });
    const t = applyDashboardFilters(defaultSpec('tasks'), filters, tasks);
    expect(t.skipped).toEqual(['period', 'programme', 'location']);
    expect(t.spec.program_id).toBeUndefined();
  });
});

it('CSV escapes user-defined labels and values, including whitespace-prefixed formulas', () => {
  expect(exploreCsv([{ '=SUM(A1)': '\t=HYPERLINK("x")', 'County, area': 'Nairobi' }])).toBe("'=SUM(A1),\"County, area\"\n\"'\t=HYPERLINK(\"\"x\"\")\",Nairobi");
});
