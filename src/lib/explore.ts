/**
 * Explore — shared client model. The catalogue (datasets, fields, breakdowns) comes from the
 * server; nothing here names a table or column. Suppressed cells arrive already hidden and are
 * shown as "<5" on screen and in every export.
 */
export const SUPPRESSED_LABEL = '<5';
export const EXPLORE_PAGE_SIZE = 25;
export const MAX_SERIES = 12;

export const MEASURE = { count: 'count', distinct: 'distinct_beneficiaries', sum: 'sum', avg: 'avg', median: 'median', pctYes: 'pct_yes', pctCategory: 'pct_category' } as const;
export type MeasureType = typeof MEASURE[keyof typeof MEASURE];
export const FIELD_TYPE = { number: 'number', category: 'category', yesno: 'yesno', date: 'date', text: 'text', multi: 'multi', time: 'time' } as const;
export type FieldType = typeof FIELD_TYPE[keyof typeof FIELD_TYPE];
export const FIELD_TYPE_LABELS: Record<string, string> = { number: 'Number', category: 'Category', yesno: 'Yes / no', date: 'Date', text: 'Text', multi: 'Multi-select', time: 'Time' };
export const SHARE = { me: 'me', team: 'team', organisation: 'organisation' } as const;
export type ShareLevel = typeof SHARE[keyof typeof SHARE];
export const SHARE_LABELS: Record<ShareLevel, string> = { me: 'Only me', team: 'My team', organisation: 'Whole organisation' };
export const PLACEMENT = { custom: 'custom', admin: 'admin', program: 'program' } as const;
export type Placement = typeof PLACEMENT[keyof typeof PLACEMENT];
export const CHART = { auto: 'auto', number: 'number', bar: 'bar', line: 'line', stacked: 'stacked', heatmap: 'heatmap', map: 'map', table: 'table' } as const;
export type ChartKind = typeof CHART[keyof typeof CHART];
export const CHART_LABELS: Record<ChartKind, string> = { auto: 'Suggested', number: 'Single number', bar: 'Bar', line: 'Line', stacked: 'Stacked bar', heatmap: 'Cross-tab', map: 'County map', table: 'Table only' };
export const TIME_GROUPS = [{ key: 't:week', label: 'Week' }, { key: 't:month', label: 'Month' }, { key: 't:quarter', label: 'Quarter' }, { key: 't:year', label: 'Year' }];
export const SOURCE_LABELS: Record<string, string> = { core: 'Records', form: 'M&E forms', survey: 'Surveys' };
export const OP_LABELS: Record<string, string> = { eq: 'is', neq: 'is not', gte: 'at least / on or after', lte: 'at most / on or before', contains: 'contains', is_set: 'is filled in', is_empty: 'is empty' };

export interface ExploreField { key: string; label: string; type: FieldType; custom?: boolean }
export interface ExploreDataset {
  key: string; label: string; description: string; grain: string; source: string;
  has_date: boolean; has_beneficiary: boolean; has_programme: boolean; has_project: boolean; people_unit: string | null;
  fields: ExploreField[]; dimensions: { key: string; label: string }[]; row_count: number; last_updated: string | null;
}
export interface ExploreFilter { field: string; op: string; value?: string; values?: string[] }
export interface ExploreSpec {
  dataset: string; measure: { type: MeasureType; field?: string; value?: string }; groups: string[]; filters: ExploreFilter[];
  date_from?: string | null; date_to?: string | null; program_id?: string | null; county?: string | null; compare?: boolean; chart?: ChartKind;
}
export interface ExploreCell { g1: string | null; g2: string | null; value: number | null; people: number | null; rows: number | null; suppressed: boolean }
export interface ExploreTotal { value: number | null; people: number | null; rows: number | null; suppressed: boolean }
export interface ExploreResult {
  dataset: { key: string; label: string; grain: string }; cells: ExploreCell[]; total: ExploreTotal | null;
  previous_cells: ExploreCell[] | null; previous_total: ExploreTotal | null; minimum_cell_size: number; people_unit: string | null; truncated: boolean;
  period: { from: string | null; to: string | null; previous_from: string | null; previous_to: string | null }; generated_at: string;
}
export interface DashboardFilters { date_from?: string | null; date_to?: string | null; program_id?: string | null; county?: string | null }

const same = (a: string | null | undefined, b: string | null | undefined) => (a ?? '').toLowerCase() === (b ?? '').toLowerCase();

export function defaultSpec(dataset: string): ExploreSpec {
  return { dataset, measure: { type: MEASURE.count }, groups: [], filters: [], chart: CHART.auto };
}

export function fieldTypeOf(ds: ExploreDataset | undefined, key: string): FieldType | null {
  if (!ds || !key) return null;
  if (key.startsWith('t:')) return ds.has_date && TIME_GROUPS.some(t => t.key === key) ? FIELD_TYPE.time : null;
  if (key.startsWith('d:')) return ds.dimensions.some(d => `d:${d.key}` === key) ? FIELD_TYPE.category : null;
  if (key.startsWith('f:')) return ds.fields.find(f => `f:${f.key}` === key)?.type ?? null;
  return null;
}
export function labelOf(ds: ExploreDataset | undefined, key: string | undefined): string {
  if (!ds || !key) return '';
  if (key.startsWith('t:')) return TIME_GROUPS.find(t => t.key === key)?.label ?? key;
  if (key.startsWith('d:')) return ds.dimensions.find(d => `d:${d.key}` === key)?.label ?? key;
  return ds.fields.find(f => `f:${f.key}` === key)?.label ?? key;
}
/** Free text, numbers and multi-selects can be counted and filtered but never used to group. */
export const canGroupBy = (type: FieldType | null) => same(type, FIELD_TYPE.category) || same(type, FIELD_TYPE.yesno) || same(type, FIELD_TYPE.date) || same(type, FIELD_TYPE.time);

export interface Option { key: string; label: string; group: string }
export function groupOptions(ds: ExploreDataset | undefined): Option[] {
  if (!ds) return [];
  return [
    ...(ds.has_date ? TIME_GROUPS.map(t => ({ key: t.key, label: t.label, group: 'Time' })) : []),
    ...ds.dimensions.map(d => ({ key: `d:${d.key}`, label: d.label, group: 'Standard breakdowns' })),
    ...ds.fields.filter(f => canGroupBy(f.type)).map(f => ({ key: `f:${f.key}`, label: f.label, group: 'Fields' })),
  ];
}
export function filterOptions(ds: ExploreDataset | undefined): Option[] {
  if (!ds) return [];
  return [
    ...ds.dimensions.map(d => ({ key: `d:${d.key}`, label: d.label, group: 'Standard breakdowns' })),
    ...ds.fields.map(f => ({ key: `f:${f.key}`, label: f.label, group: 'Fields' })),
  ];
}
export function opsFor(type: FieldType | null): string[] {
  const t = (type ?? '').toLowerCase();
  const base = t === FIELD_TYPE.category || t === FIELD_TYPE.time ? ['eq', 'neq'] : t === FIELD_TYPE.yesno || t === FIELD_TYPE.multi ? ['eq']
    : t === FIELD_TYPE.number ? ['eq', 'gte', 'lte'] : t === FIELD_TYPE.date ? ['gte', 'lte'] : t === FIELD_TYPE.text ? ['contains'] : [];
  return [...base, 'is_set', 'is_empty'];
}
export const opNeedsValue = (op: string) => !same(op, 'is_set') && !same(op, 'is_empty');

export interface MeasureOption { type: MeasureType; label: string; needs: FieldType[] | null }
export function measureOptions(ds: ExploreDataset | undefined): MeasureOption[] {
  if (!ds) return [];
  const has = (t: FieldType) => ds.fields.some(f => same(f.type, t));
  return [
    { type: MEASURE.count, label: 'Count of records', needs: null },
    ...(ds.has_beneficiary ? [{ type: MEASURE.distinct, label: 'Distinct beneficiaries', needs: null }] : []),
    ...(has(FIELD_TYPE.number) ? [{ type: MEASURE.sum, label: 'Sum of…', needs: [FIELD_TYPE.number] }, { type: MEASURE.avg, label: 'Average of…', needs: [FIELD_TYPE.number] }, { type: MEASURE.median, label: 'Median of…', needs: [FIELD_TYPE.number] }] : []),
    ...(has(FIELD_TYPE.yesno) ? [{ type: MEASURE.pctYes, label: '% yes for…', needs: [FIELD_TYPE.yesno] }] : []),
    ...(has(FIELD_TYPE.category) || has(FIELD_TYPE.multi) ? [{ type: MEASURE.pctCategory, label: '% in a category of…', needs: [FIELD_TYPE.category, FIELD_TYPE.multi] }] : []),
  ] as MeasureOption[];
}
export const isPercent = (type: MeasureType) => same(type, MEASURE.pctYes) || same(type, MEASURE.pctCategory);
export function measureLabel(ds: ExploreDataset | undefined, m: ExploreSpec['measure']): string {
  const field = ds?.fields.find(f => f.key === m.field)?.label ?? '';
  switch (m.type) {
    case MEASURE.count: return 'Records';
    case MEASURE.distinct: return 'Distinct beneficiaries';
    case MEASURE.sum: return `Sum of ${field}`;
    case MEASURE.avg: return `Average ${field}`;
    case MEASURE.median: return `Median ${field}`;
    case MEASURE.pctYes: return `% yes — ${field}`;
    case MEASURE.pctCategory: return `% ${m.value ?? ''} — ${field}`;
    default: return 'Value';
  }
}

/** A question is ready when its measure has everything it needs. */
export function specReady(spec: ExploreSpec | null, ds: ExploreDataset | undefined): boolean {
  if (!spec || !ds || spec.dataset !== ds.key) return false;
  const opt = measureOptions(ds).find(o => o.type === spec.measure.type);
  if (!opt) return false;
  if (opt.needs) {
    const f = ds.fields.find(x => x.key === spec.measure.field);
    if (!f || !opt.needs.some(t => same(t, f.type))) return false;
    if (same(spec.measure.type, MEASURE.pctCategory) && !spec.measure.value) return false;
  }
  return spec.filters.every(f => fieldTypeOf(ds, f.field) && (!opNeedsValue(f.op) || !!f.value));
}

/** Drop anything the chosen dataset does not offer (used when switching datasets or opening an old view). */
export function normaliseSpec(spec: ExploreSpec, ds: ExploreDataset): ExploreSpec {
  const opt = measureOptions(ds).find(o => o.type === spec.measure.type);
  const field = ds.fields.find(f => f.key === spec.measure.field);
  const measure = !opt ? { type: MEASURE.count } : opt.needs && (!field || !opt.needs.some(t => same(t, field.type))) ? { type: spec.measure.type } : spec.measure;
  return {
    ...spec, dataset: ds.key, measure,
    groups: spec.groups.filter(g => canGroupBy(fieldTypeOf(ds, g))).slice(0, 2),
    filters: spec.filters.filter(f => fieldTypeOf(ds, f.field)),
    date_from: ds.has_date ? spec.date_from ?? null : null, date_to: ds.has_date ? spec.date_to ?? null : null,
    compare: ds.has_date ? !!spec.compare : false, program_id: ds.has_programme ? spec.program_id ?? null : null,
  };
}

/** What goes to the server: no display-only keys, no empty values. */
export function toServerSpec(spec: ExploreSpec) {
  const measure: ExploreSpec['measure'] = { type: spec.measure.type };
  if (spec.measure.field) measure.field = spec.measure.field;
  if (spec.measure.value) measure.value = spec.measure.value;
  return {
    dataset: spec.dataset, measure, groups: spec.groups.filter(Boolean).slice(0, 2),
    filters: spec.filters.map(f => opNeedsValue(f.op) ? { field: f.field, op: f.op, value: f.value ?? '' } : { field: f.field, op: f.op }),
    date_from: spec.date_from || null, date_to: spec.date_to || null, program_id: spec.program_id || null, county: spec.county || null,
    compare: !!(spec.compare && spec.date_from && spec.date_to),
  };
}

export function encodeSpec(spec: ExploreSpec): string { return JSON.stringify(spec); }
export function decodeSpec(raw: string | null | undefined): ExploreSpec | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    if (!v || typeof v.dataset !== 'string' || !v.measure || typeof v.measure.type !== 'string') return null;
    return { ...defaultSpec(v.dataset), ...v, groups: Array.isArray(v.groups) ? v.groups.slice(0, 2) : [], filters: Array.isArray(v.filters) ? v.filters : [] };
  } catch { return null; }
}

/**
 * Suggest the chart for the chosen breakdowns: time → line; one category → bar;
 * two categories → stacked bar, or a cross-tab when the second has many values.
 */
export function suggestChart(types: (FieldType | null)[], secondValues = 0): ChartKind {
  const [a, b] = types;
  const timeLike = (t: FieldType | null | undefined) => same(t, FIELD_TYPE.time) || same(t, FIELD_TYPE.date);
  if (!a) return CHART.number;
  if (timeLike(a)) return CHART.line;
  if (!b) return CHART.bar;
  if (timeLike(b)) return CHART.line;
  return secondValues > 6 ? CHART.heatmap : CHART.stacked;
}
export function resolveChart(spec: ExploreSpec, ds: ExploreDataset | undefined, result: ExploreResult | undefined): ChartKind {
  const chosen = spec.chart ?? CHART.auto;
  if (!same(chosen, CHART.auto)) return chosen;
  if (spec.groups.length === 1 && spec.groups[0] === 'd:county') return CHART.map;
  const second = new Set((result?.cells ?? []).map(c => c.g2)).size;
  return suggestChart(spec.groups.map(g => fieldTypeOf(ds, g)), second);
}

export function formatValue(value: number | null | undefined, suppressed: boolean, type: MeasureType): string {
  if (suppressed) return SUPPRESSED_LABEL;
  if (value == null) return '—';
  return isPercent(type) ? `${value}%` : Number(value).toLocaleString('en-KE', { maximumFractionDigits: 2 });
}
const cellKey = (c: { g1: string | null; g2: string | null }) => `${c.g1 ?? ''}\u0000${c.g2 ?? ''}`;
export function previousByCell(result: ExploreResult): Map<string, ExploreCell> {
  return new Map((result.previous_cells ?? []).map(c => [cellKey(c), c]));
}
export function previousFor(map: Map<string, ExploreCell>, c: ExploreCell) { return map.get(cellKey(c)); }
/** Percentage change, only when both sides are visible and the earlier one is not zero. */
export function changePct(current: number | null | undefined, previous: number | null | undefined): number | null {
  if (current == null || previous == null || previous === 0) return null;
  return Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
}

export interface Pivot { rows: string[]; cols: string[]; data: Record<string, unknown>[]; get: (r: string, c: string) => ExploreCell | undefined }
export function pivot(cells: ExploreCell[]): Pivot {
  const rows = Array.from(new Set(cells.map(c => c.g1 ?? 'All')));
  const cols = Array.from(new Set(cells.map(c => c.g2 ?? 'All')));
  const index = new Map(cells.map(c => [`${c.g1 ?? 'All'}\u0000${c.g2 ?? 'All'}`, c]));
  const data = rows.map(r => {
    const row: Record<string, unknown> = { name: r };
    cols.forEach(c => { const cell = index.get(`${r}\u0000${c}`); row[c] = cell && !cell.suppressed ? cell.value : null; });
    return row;
  });
  return { rows, cols, data, get: (r, c) => index.get(`${r}\u0000${c}`) };
}

export interface ExportLabels { g1?: string; g2?: string; measure: string; people?: string }
/** Rows for CSV / Excel. A hidden cell is written as "<5" — never a number, never blank. */
export function toExportRows(result: ExploreResult, labels: ExportLabels, type: MeasureType): Record<string, unknown>[] {
  const prev = previousByCell(result);
  const hasPrev = !!result.previous_cells;
  const show = (v: number | null | undefined, suppressed: boolean) => suppressed ? SUPPRESSED_LABEL : v ?? '';
  const row = (c: ExploreCell, name?: string) => {
    const p = previousFor(prev, c);
    const out: Record<string, unknown> = {};
    if (labels.g1) out[labels.g1] = name ?? c.g1 ?? '';
    if (labels.g2) out[labels.g2] = c.g2 ?? '';
    out[labels.measure] = show(c.value, c.suppressed);
    if (result.people_unit) out[labels.people ?? 'People'] = show(c.people, c.suppressed);
    if (hasPrev) {
      out['Previous period'] = p ? show(p.value, p.suppressed) : '';
      const change = p && !p.suppressed && !c.suppressed ? changePct(c.value, p.value) : null;
      out['Change %'] = change ?? '';
    }
    return out;
  };
  if (!labels.g1) {
    const t = result.total ?? { value: null, people: null, rows: null, suppressed: false };
    const p = result.previous_total;
    const out: Record<string, unknown> = { [labels.measure]: show(t.value, t.suppressed) };
    if (result.people_unit) out[labels.people ?? 'People'] = show(t.people, t.suppressed);
    if (p) { out['Previous period'] = show(p.value, p.suppressed); out['Change %'] = !p.suppressed && !t.suppressed ? changePct(t.value, p.value) ?? '' : ''; }
    return [out];
  }
  void type;
  return result.cells.map(c => row(c));
}

/** Dashboard-level filters replace the tile's own period, programme and location where the dataset supports them. */
export function applyDashboardFilters(spec: ExploreSpec, filters: DashboardFilters, ds: ExploreDataset | undefined): { spec: ExploreSpec; skipped: string[] } {
  const skipped: string[] = [];
  const next: ExploreSpec = { ...spec };
  if (filters.date_from || filters.date_to) {
    if (ds?.has_date) { next.date_from = filters.date_from || null; next.date_to = filters.date_to || null; }
    else skipped.push('period');
  }
  if (filters.program_id) { if (ds?.has_programme) next.program_id = filters.program_id; else skipped.push('programme'); }
  if (filters.county) {
    if (ds?.dimensions.some(d => d.key === 'county')) next.county = filters.county; else skipped.push('location');
  }
  return { spec: next, skipped };
}

export function completenessPct(filled: number | null | undefined, rows: number | null | undefined): number | null {
  if (!rows || filled == null) return null;
  return Math.round((filled / rows) * 100);
}
export const exploreLink = (spec: ExploreSpec, viewId?: string) => `/explore?q=${encodeURIComponent(encodeSpec(spec))}${viewId ? `&view=${viewId}` : ''}`;

/** CSV formula protection applies to both user-defined field labels and category values. */
export function exploreCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return '';
  const headers = Array.from(new Set(rows.flatMap(r => Object.keys(r))));
  const escape = (v: unknown): string => {
    if (v == null) return '';
    let raw = String(v);
    if (typeof v === 'string' && /^[\s\u0000-\u001f]*[=+@\-]/.test(raw)) raw = "'" + raw;
    return /[",\r\n]/.test(raw) ? '"' + raw.replace(/"/g, '""') + '"' : raw;
  };
  return [headers.map(escape).join(','), ...rows.map(r => headers.map(h => escape(r[h])).join(','))].join('\n');
}
