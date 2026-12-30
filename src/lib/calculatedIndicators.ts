/**
 * Self-calculating indicators — shared client model. Calculation itself runs on the server
 * through the protected Explore engine; nothing here reads records.
 */
import { MEASURE, toServerSpec, defaultSpec, type ExploreSpec } from '@/lib/explore';

export const INDICATOR_PERIOD = { monthly: 'monthly', quarterly: 'quarterly', termly: 'termly', yearly: 'yearly' } as const;
export type IndicatorPeriod = typeof INDICATOR_PERIOD[keyof typeof INDICATOR_PERIOD];
export const INDICATOR_PERIOD_LABELS: Record<IndicatorPeriod, string> = { monthly: 'Monthly', quarterly: 'Quarterly', termly: 'Termly (dates you set)', yearly: 'Annual' };
export const INDICATOR_STATUS = { onTrack: 'on_track', atRisk: 'at_risk', offTrack: 'off_track', noData: 'no_data' } as const;
export type IndicatorStatus = typeof INDICATOR_STATUS[keyof typeof INDICATOR_STATUS];
export const INDICATOR_STATUS_LABELS: Record<IndicatorStatus, string> = { on_track: 'On track', at_risk: 'At risk', off_track: 'Off track', no_data: 'No data' };
export const INDICATOR_STATUS_CLASS: Record<IndicatorStatus, string> = {
  on_track: 'bg-success/10 text-success border-success/30', at_risk: 'bg-warning/10 text-warning border-warning/30',
  off_track: 'bg-destructive/10 text-destructive border-destructive/30', no_data: 'bg-muted text-muted-foreground border-border',
};
export const RATIO_SCALE = { percentage: 'percentage', ratio: 'ratio' } as const;
export const REQUIRED_DISAGGREGATIONS = [
  { key: 'd:sex', label: 'Sex' }, { key: 'd:age_band', label: 'Age band' }, { key: 'd:disability', label: 'Disability' },
  { key: 'd:county', label: 'County' }, { key: 'd:sub_county', label: 'Sub-county' }, { key: 'd:ward', label: 'Ward / location' },
];
export const MAX_DISAGGREGATIONS = 2;
export const DEFAULT_ON_TRACK = 80;
export const DEFAULT_AT_RISK = 50;

export interface TermDates { start: string; end: string }
export interface IndicatorDefinition {
  view: ExploreSpec; denominator: ExploreSpec | null; ratio_scale: string; period: IndicatorPeriod;
  terms: TermDates[]; on_track: number; at_risk: number; computation_user_id?: string;
}
const same = (a: unknown, b: unknown) => String(a ?? '').toLowerCase() === String(b ?? '').toLowerCase();

export function readDefinition(formulaConfig: unknown): IndicatorDefinition | null {
  const d = (formulaConfig as any)?.explore_definition;
  if (!d || typeof d !== 'object' || !d.view?.dataset) return null;
  return {
    view: { ...defaultSpec(d.view.dataset), ...d.view, groups: Array.isArray(d.view.groups) ? d.view.groups : [], filters: Array.isArray(d.view.filters) ? d.view.filters : [] },
    denominator: d.denominator?.dataset ? { ...defaultSpec(d.denominator.dataset), ...d.denominator, groups: [], filters: Array.isArray(d.denominator.filters) ? d.denominator.filters : [] } : null,
    ratio_scale: same(d.ratio_scale, RATIO_SCALE.ratio) ? RATIO_SCALE.ratio : RATIO_SCALE.percentage,
    period: (Object.values(INDICATOR_PERIOD) as string[]).includes(String(d.period).toLowerCase()) ? String(d.period).toLowerCase() as IndicatorPeriod : INDICATOR_PERIOD.quarterly,
    terms: Array.isArray(d.terms) ? d.terms.filter((t: any) => t?.start && t?.end) : [],
    on_track: Number.isFinite(Number(d.on_track)) ? Number(d.on_track) : DEFAULT_ON_TRACK,
    at_risk: Number.isFinite(Number(d.at_risk)) ? Number(d.at_risk) : DEFAULT_AT_RISK,
    computation_user_id: d.computation_user_id,
  };
}
export function emptyDefinition(dataset: string): IndicatorDefinition {
  return { view: defaultSpec(dataset), denominator: null, ratio_scale: RATIO_SCALE.percentage, period: INDICATOR_PERIOD.quarterly, terms: [], on_track: DEFAULT_ON_TRACK, at_risk: DEFAULT_AT_RISK };
}
/** Ratios divide two counts; other measures stand on their own. */
export const ratioMeasureAllowed = (type: string) => same(type, MEASURE.count) || same(type, MEASURE.distinct);

export function definitionProblem(d: IndicatorDefinition): string | null {
  if (!d.view.dataset) return 'Choose a dataset.';
  if (d.view.groups.length > MAX_DISAGGREGATIONS) return `Choose at most ${MAX_DISAGGREGATIONS} disaggregations.`;
  if (d.denominator && (!ratioMeasureAllowed(d.view.measure.type) || !ratioMeasureAllowed(d.denominator.measure.type))) return 'A ratio divides two counts: use "Count of records" or "Distinct beneficiaries" on both sides.';
  if (!(d.on_track > d.at_risk) || d.at_risk < 0) return 'The on-track threshold must be higher than the at-risk threshold.';
  if (same(d.period, INDICATOR_PERIOD.termly)) {
    if (!d.terms.length) return 'Add the start and end date of at least one term.';
    if (d.terms.some(t => !t.start || !t.end || t.end < t.start)) return 'Each term needs an end date on or after its start date.';
  }
  return null;
}
export function toServerDefinition(d: IndicatorDefinition) {
  return {
    view: toServerSpec(d.view), denominator: d.denominator ? { ...toServerSpec(d.denominator), groups: [] } : null,
    ratio_scale: d.ratio_scale, period: d.period, terms: same(d.period, INDICATOR_PERIOD.termly) ? d.terms : [], on_track: d.on_track, at_risk: d.at_risk,
  };
}

const iso = (y: number, m: number, day: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
export interface ReportingPeriod { start: string; end: string; label: string }
/** Reporting periods that have started, newest first. Terms come only from the dates the organisation set. */
export function reportingPeriods(d: Pick<IndicatorDefinition, 'period' | 'terms'>, today: string, count = 6): ReportingPeriod[] {
  const [y, m] = today.split('-').map(Number);
  const out: ReportingPeriod[] = [];
  if (same(d.period, INDICATOR_PERIOD.termly)) {
    return [...d.terms].filter(t => t.start && t.end && t.end >= t.start && t.start <= today).sort((a, b) => b.start.localeCompare(a.start)).slice(0, count)
      .map(t => ({ start: t.start, end: t.end, label: `Term ${t.start} – ${t.end}` }));
  }
  for (let i = 0; i < count; i++) {
    if (same(d.period, INDICATOR_PERIOD.monthly)) {
      const dt = new Date(Date.UTC(y, m - 1 - i, 1)); const yy = dt.getUTCFullYear(), mm = dt.getUTCMonth();
      out.push({ start: iso(yy, mm, 1), end: iso(yy, mm, lastDay(yy, mm)), label: `${dt.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' })} ${yy}` });
    } else if (same(d.period, INDICATOR_PERIOD.yearly)) {
      out.push({ start: iso(y - i, 0, 1), end: iso(y - i, 11, 31), label: String(y - i) });
    } else {
      const q = Math.floor((m - 1) / 3) - i; const dt = new Date(Date.UTC(y, q * 3, 1)); const yy = dt.getUTCFullYear(), mm = dt.getUTCMonth();
      out.push({ start: iso(yy, mm, 1), end: iso(yy, mm + 2, lastDay(yy, mm + 2)), label: `Q${mm / 3 + 1} ${yy}` });
    }
  }
  return out;
}

/** Status from achievement, using the indicator's own thresholds. */
export function statusFromAchievement(percent: number | null | undefined, onTrack = DEFAULT_ON_TRACK, atRisk = DEFAULT_AT_RISK): IndicatorStatus {
  if (percent == null || !Number.isFinite(percent)) return INDICATOR_STATUS.noData;
  return percent >= onTrack ? INDICATOR_STATUS.onTrack : percent >= atRisk ? INDICATOR_STATUS.atRisk : INDICATOR_STATUS.offTrack;
}
export function normaliseStatus(s: unknown): IndicatorStatus {
  const v = String(s ?? '').toLowerCase();
  return (Object.values(INDICATOR_STATUS) as string[]).includes(v) ? v as IndicatorStatus : INDICATOR_STATUS.noData;
}
export type Trend = 'up' | 'down' | 'flat' | null;
export function trendOf(current: number | null | undefined, previous: number | null | undefined): Trend {
  if (current == null || previous == null) return null;
  return current > previous ? 'up' : current < previous ? 'down' : 'flat';
}
/** Whether a movement is good news depends on the indicator's direction. */
export function trendIsGood(trend: Trend, direction: string): boolean | null {
  if (!trend || trend === 'flat' || same(direction, 'neutral')) return null;
  return same(direction, 'down_is_good') ? trend === 'down' : trend === 'up';
}

export interface Rollup { total: number; measured: number; onTrack: number; percentOnTrack: number | null; status: IndicatorStatus }
/** % of measured indicators on track; indicators without data are counted but never treated as on track. */
export function rollupStatuses(statuses: IndicatorStatus[]): Rollup {
  const measured = statuses.filter(s => s !== INDICATOR_STATUS.noData);
  const onTrack = measured.filter(s => s === INDICATOR_STATUS.onTrack).length;
  const percentOnTrack = measured.length ? Math.round(onTrack / measured.length * 100) : null;
  return { total: statuses.length, measured: measured.length, onTrack, percentOnTrack, status: statusFromAchievement(percentOnTrack) };
}
export interface LogframeNode { id: string; parent_id: string | null; level: string; indicator_ids?: string[] | null }
/** Each entry's indicators include those of every entry beneath it (outputs → outcomes → goal). */
export function rollupLogframe(entries: LogframeNode[], indicatorEntry: Record<string, string | null>, statusByIndicator: Record<string, IndicatorStatus>): Record<string, Rollup & { indicatorIds: string[] }> {
  const own: Record<string, Set<string>> = {};
  entries.forEach(e => { own[e.id] = new Set((e.indicator_ids ?? []).filter(id => id in statusByIndicator)); });
  Object.entries(indicatorEntry).forEach(([ind, entry]) => { if (entry && own[entry] && ind in statusByIndicator) own[entry].add(ind); });
  const children: Record<string, string[]> = {};
  entries.forEach(e => { if (e.parent_id && own[e.parent_id]) (children[e.parent_id] ||= []).push(e.id); });
  const collect = (id: string, seen: Set<string>): Set<string> => {
    if (seen.has(id)) return new Set();
    seen.add(id);
    const all = new Set(own[id]);
    (children[id] ?? []).forEach(c => collect(c, seen).forEach(x => all.add(x)));
    return all;
  };
  const out: Record<string, Rollup & { indicatorIds: string[] }> = {};
  entries.forEach(e => { const ids = Array.from(collect(e.id, new Set())); out[e.id] = { ...rollupStatuses(ids.map(i => statusByIndicator[i])), indicatorIds: ids }; });
  return out;
}

export interface DisaggregatedCell { g1: string | null; g2: string | null; is_total: boolean; value: number | null; numerator: number | null; denominator: number | null; suppressed: boolean }
