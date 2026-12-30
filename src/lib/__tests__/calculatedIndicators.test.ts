import { describe, expect, it } from 'vitest';
import { definitionProblem, emptyDefinition, reportingPeriods, rollupLogframe, rollupStatuses, statusFromAchievement, trendIsGood, trendOf, readDefinition, toServerDefinition } from '@/lib/calculatedIndicators';

describe('calculated indicators', () => {
  it('uses per-indicator thresholds for on track / at risk / off track', () => {
    expect(statusFromAchievement(85)).toBe('on_track');
    expect(statusFromAchievement(85, 90, 60)).toBe('at_risk');
    expect(statusFromAchievement(59, 90, 60)).toBe('off_track');
    expect(statusFromAchievement(null)).toBe('no_data');
  });
  it('trend arrow compares with the last period and respects direction', () => {
    expect(trendOf(10, 8)).toBe('up');
    expect(trendOf(null, 8)).toBeNull();
    expect(trendIsGood('up', 'down_is_good')).toBe(false);
    expect(trendIsGood('down', 'down_is_good')).toBe(true);
    expect(trendIsGood('flat', 'up_is_good')).toBeNull();
  });
  it('builds calendar periods and uses only the term dates the organisation set', () => {
    expect(reportingPeriods({ period: 'quarterly', terms: [] }, '2026-12-29', 2)).toEqual([
      { start: '2026-10-01', end: '2026-12-31', label: 'Q4 2026' }, { start: '2026-07-01', end: '2026-09-30', label: 'Q3 2026' }]);
    expect(reportingPeriods({ period: 'monthly', terms: [] }, '2027-01-15', 2).map(p => p.start)).toEqual(['2027-01-01', '2026-12-01']);
    expect(reportingPeriods({ period: 'termly', terms: [] }, '2026-12-29')).toEqual([]);
    const terms = [{ start: '2026-01-05', end: '2026-04-03' }, { start: '2027-01-04', end: '2027-04-02' }];
    expect(reportingPeriods({ period: 'termly', terms }, '2026-12-29').map(p => p.start)).toEqual(['2026-01-05']);
  });
  it('requires term dates, sane thresholds and count measures for ratios', () => {
    const d = emptyDefinition('attendance');
    expect(definitionProblem(d)).toBeNull();
    expect(definitionProblem({ ...d, period: 'termly' })).toMatch(/term/);
    expect(definitionProblem({ ...d, on_track: 40, at_risk: 50 })).toMatch(/threshold/);
    expect(definitionProblem({ ...d, view: { ...d.view, measure: { type: 'avg', field: 'x' } }, denominator: emptyDefinition('needs').view })).toMatch(/ratio/i);
    expect(definitionProblem({ ...d, view: { ...d.view, groups: ['d:sex', 'd:age_band', 'd:county'] } })).toMatch(/at most 2/);
  });
  it('round-trips a stored definition and never sends term dates for calendar periods', () => {
    const stored = { explore_definition: { view: { dataset: 'attendance', measure: { type: 'pct_yes', field: 'attended' }, groups: ['d:sex'], filters: [] }, denominator: null, period: 'termly', terms: [{ start: '2026-01-05', end: '2026-04-03' }], on_track: 90, at_risk: 70 } };
    const d = readDefinition(stored)!;
    expect(d.on_track).toBe(90);
    expect(toServerDefinition(d).terms).toHaveLength(1);
    expect(toServerDefinition({ ...d, period: 'monthly' }).terms).toEqual([]);
    expect(readDefinition({ table: 'beneficiaries' })).toBeNull();
  });
  it('rolls indicator status up outputs → outcomes → goal without counting missing data as on track', () => {
    expect(rollupStatuses(['on_track', 'no_data'])).toMatchObject({ total: 2, measured: 1, percentOnTrack: 100, status: 'on_track' });
    expect(rollupStatuses(['no_data']).status).toBe('no_data');
    const entries = [{ id: 'goal', parent_id: null, level: 'goal' }, { id: 'outcome', parent_id: 'goal', level: 'outcome' }, { id: 'output', parent_id: 'outcome', level: 'output', indicator_ids: ['c'] }];
    const r = rollupLogframe(entries, { a: 'outcome', b: 'output', c: null }, { a: 'on_track', b: 'off_track', c: 'off_track' });
    expect(r.output).toMatchObject({ total: 2, percentOnTrack: 0, status: 'off_track' });
    expect(r.outcome).toMatchObject({ total: 3, percentOnTrack: 33, status: 'off_track' });
    expect(r.goal.total).toBe(3);
  });
});
