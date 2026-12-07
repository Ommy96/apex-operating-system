import { describe, it, expect } from 'vitest';
import { heroClauses, isInstitutionalDonor, programmeChildrenLabel, moneyParts, type DonorOverview } from '../donorOverview';

const base: DonorOverview = { year: 2026, minimum_cell: 5, money_visible: true, children: 550, programmes: Array.from({ length: 6 }, (_, i) => ({ id: `${i}`, name: `P${i}`, description: null, children: 10, last_update: null, received: null, allocated: null })),
  visits: 0, attendance: null, attendance_children: 0, reach: [], reach_other: null, reach_hidden: false, badges: {}, reports: [] };

describe('donor overview', () => {
  it('institution, church, corporate and government get the institutional dashboard', () => {
    ['institution', 'Church', 'corporate', 'government'].forEach((t) => expect(isInstitutionalDonor(t)).toBe(true));
    ['individual', 'family', null].forEach((t) => expect(isInstitutionalDonor(t as any)).toBe(false));
  });
  it('hero leaves out clauses without data instead of showing zero', () => {
    const c = heroClauses(base);
    expect(c.map((x) => x.text)).toEqual(['550 children supported across 6 programmes']);
    const full = heroClauses({ ...base, visits: 128, attendance: 94 });
    expect(full.map((x) => x.text)).toEqual(['550 children supported across 6 programmes', '128 home and school visits', '94% school attendance']);
  });
  it('programme cards band groups under the minimum cell size', () => {
    expect(programmeChildrenLabel(1)).toBe('Fewer than 5 children');
    expect(programmeChildrenLabel(488)).toBe('488 children reached');
  });
  it('never adds different currencies together', () => {
    expect(moneyParts([{ currency: 'KES', amount: 100 }, { currency: 'USD', amount: 5 }])).toContain(' + ');
    expect(moneyParts([{ currency: 'KES', amount: 0 }])).toBeNull();
  });
});

import { documentShareable, storyReady } from '../shareQueue';
describe('ready to share queue', () => {
  it('never offers consent, medical or intake documents', () => {
    expect(documentShareable('consent_form')).toBe(false);
    expect(documentShareable('Medical_report')).toBe(false);
    expect(documentShareable('appreciation_letter')).toBe(true);
  });
  it('offers only approved, consent-checked, unpublished stories', () => {
    expect(storyReady({ approved_at: '2026-01-01', consent_checked: true, status: 'approved' })).toBe(true);
    expect(storyReady({ approved_at: '2026-01-01', consent_checked: false, status: 'approved' })).toBe(false);
    expect(storyReady({ approved_at: '2026-01-01', consent_checked: true, status: 'Published' })).toBe(false);
  });
});
