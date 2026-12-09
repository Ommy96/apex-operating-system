import { describe, it, expect } from 'vitest';
import { canonicalDonorTab, landingDates, LANDING_PERIOD, programmeOrder, isNewItem } from '../donorLanding';
import type { PeriodReport } from '../donorPeriodReport';

describe('donor landing period and navigation rules', () => {
  it('keeps old money and activity links working through the consolidated tabs', () => {
    expect(canonicalDonorTab('allocations')).toBe('money');
    ['feed','impact','visits'].forEach(tab => expect(canonicalDonorTab(tab)).toBe('stories'));
  });
  it('uses January 1 for this year', () => {
    expect(landingDates(LANDING_PERIOD.YEAR,new Date(2026,11,9),4)).toMatchObject({start:'2026-01-01',end:'2026-12-09'});
  });
  it('anchors terms to the saved term length rather than guessing', () => {
    expect(landingDates(LANDING_PERIOD.TERM,new Date(2026,11,9),4)).toMatchObject({start:'2026-09-01',end:'2026-12-09',termAvailable:true});
    expect(landingDates(LANDING_PERIOD.TERM,new Date(2026,11,9),null).termAvailable).toBe(false);
  });
  it('all time includes historic records', () => {
    expect(landingDates(LANDING_PERIOD.ALL,new Date(2026,11,9),null).start).toBe('1900-01-01');
  });
  it('counts approval after the previous visit, not on the first visit or at the same instant', () => {
    expect(isNewItem('2026-12-09T12:00:00Z','2026-12-08T12:00:00Z')).toBe(true);
    expect(isNewItem('2026-12-08T12:00:00Z','2026-12-08T12:00:00Z')).toBe(false);
    expect(isNewItem('2026-12-09T12:00:00Z',null)).toBe(false);
  });
  it('orders programmes by reach, then received money in the same period/currency', () => {
    const report = {programme_money:[{id:'a',received:[{date:'2026-12-09',amount:10,currency:'KES'}]},{id:'b',received:[{date:'2026-12-09',amount:20,currency:'KES'}]}]} as unknown as PeriodReport;
    expect(programmeOrder([{id:'a',children:10},{id:'b',children:10},{id:'c',children:20}],report,'KES',{start:'2026-01-01',end:'2026-12-31'}).map(p=>p.id)).toEqual(['c','b','a']);
  });
});
