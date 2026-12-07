import { describe, it, expect } from 'vitest';
import { sponsoredPeople, anniversaryDate } from '../donorSponsorship';
import { receivedRows, transactionTotal, transactionValue } from '../donorMoney';
const relationship = { status: 'ACTIVE', started_on: '2023-12-12', start_date_verified: true, beneficiary: { id: 'henry', first_name: 'Henry', consent_given: true } };
describe('donor portal defect rules', () => {
  it('renders Henry once despite three receipts and repeated relationships', () => {
    const rows = sponsoredPeople([relationship, relationship], [1,2,3].map(n => ({ beneficiary_id: 'henry', amount_received: n })));
    expect(rows.map(r => r.id)).toEqual(['henry']); expect(rows[0].receipts).toHaveLength(3);
  });
  it('never creates a sponsored person from receipt history alone', () => expect(sponsoredPeople([], [{ beneficiary_id: 'henry' }])).toEqual([]));
  it('excludes ended sponsorships', () => expect(sponsoredPeople([{ ...relationship, ended_on: '2026-01-01' }], [])).toEqual([]));
  it('suppresses January bulk-import starts marked unverified', () => {
    const row = sponsoredPeople([{ ...relationship, started_on: '2026-01-01', start_date_verified: false }], [])[0];
    expect(anniversaryDate(row.started_on, new Date('2026-12-07T12:00:00'))).toBeNull();
  });
  it('uses a real relationship anniversary', () => expect(anniversaryDate('2023-12-12', new Date('2026-12-07T12:00:00'))?.daysAway).toBe(5));
  it('does not invent unknown anniversaries', () => expect(anniversaryDate(null, new Date())).toBeNull());
  it('sums the two recorded NSP-AID receipts to KES 105000', () => {
    const rows = receivedRows([], [{ amount_received: 45000, currency: 'KES' }, { amount_received: 60000, currency: 'KES' }]);
    expect(rows.reduce((sum,r) => sum + Number(r.amount),0)).toBe(105000);
  });
  it('does not count a donation and its mirrored receipt twice', () => expect(receivedRows([{ id:'d', amount:60000, currency:'KES', status:'received' }], [{ donation_id:'d', amount_received:60000, currency:'KES' }])).toHaveLength(1));
  it('converts only with the stored transaction rate', () => expect(transactionValue({ amount:105000, currency:'KES', fx_snapshot:{ USD:0.007 } }, 'USD')).toBeCloseTo(735));
  it('keeps KES without a dollar symbol when USD rate is absent', () => { const value=transactionTotal([{ amount:105000, currency:'KES' }], 'USD'); expect(value).toContain('105,000'); expect(value).toContain('FX unavailable'); expect(value).not.toContain('$'); });
});