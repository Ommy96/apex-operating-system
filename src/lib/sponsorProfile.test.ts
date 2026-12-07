import { describe, it, expect } from 'vitest';
import { ageWithBirth, costLine, journeyRows, profileFileName, type SponsorProfilePack } from './sponsorProfile';

const pack = (o: Partial<SponsorProfilePack> = {}): SponsorProfilePack => ({
  organization: { name: 'Heart to Heart', logo_url: null, primary_color: null, description: null, place: 'Nairobi, Kenya', term_months: null },
  child: { id: '1', consented: true, name: 'Samson Ongoro', first_name: 'Samson', photo_path: null, date_of_birth: null, gender: null, tagline: null, bio: null, bio_updated_at: null },
  programmes: [], joined: { date: null, programme: null }, progression: [], updates: [], needs_met: [], allocated: [], needs_open: [],
  monthly_cost: null, currency: 'KES', ...o,
});

describe('sponsor profile rules', () => {
  it('shows cost per month without a term length', () => expect(costLine(pack({ monthly_cost: 7000 }))).toBe('KES 7,000 per month keeps Samson in school'));
  it('shows cost per term when the org set a term length', () =>
    expect(costLine(pack({ monthly_cost: 7000, organization: { ...pack().organization, term_months: 3 } }))).toBe('KES 21,000 per term keeps Samson in school'));
  it('leaves the cost line out without a cost', () => expect(costLine(pack())).toBeNull());
  it('writes no journey rows without data', () => expect(journeyRows(pack())).toEqual([]));
  it('ends the journey with the latest approved update in bold', () => {
    const rows = journeyRows(pack({ joined: { date: '2021-02-01', programme: 'Education' }, updates: [
      { date: '2023-05-01', title: 'Term report', content: 'Old' }, { date: '2025-04-01', title: 'Visit', content: 'Doing well' }] }));
    expect(rows[0].text).toBe('Joined the Heart to Heart Education programme in February 2021');
    expect(rows.at(-1)).toEqual({ label: 'Latest update (2025):', text: 'Doing well', bold: true });
    expect(rows.map((r) => r.label)).toEqual(['2021', '2023', 'Latest update (2025):']);
  });
  it('shows the birth date beside the age', () => expect(ageWithBirth(19, '2007-04-14')).toBe('19 years (born 14 April 2007)'));
  it('shows the age alone without a birth date', () => expect(ageWithBirth(19, null)).toBe('19 years'));
  it('names the file Full_Name_Sponsorship_Profile_YYYY-MM', () =>
    expect(profileFileName(pack(), new Date(2026, 11, 8))).toBe('Samson_Ongoro_Sponsorship_Profile_2026-12.pdf'));
});
