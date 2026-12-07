import { describe, it, expect } from 'vitest';
import { activeProgrammeEnrollments, findMatch, matchPeople, programmeColourIndex, programmesByChildFrom, toSearchPeople } from './donorPortalDisplay';

const prog = (id: string, deleted_at: string | null = null) => ({ id, name: id, deleted_at });

describe('donor portal display rules', () => {
  it('counts only active enrolments in live programmes', () => {
    const rows = [
      { beneficiary_id: 'a', status: 'Active', program: prog('edu') },
      { beneficiary_id: 'a', status: 'exited', program: prog('feed') },
      { beneficiary_id: 'b', status: 'active', program: prog('old', '2026-01-01') },
      { beneficiary_id: 'b', status: 'active', program: prog('edu') },
      { beneficiary_id: 'b', status: 'active', program: prog('feed') },
    ];
    const byChild = programmesByChildFrom(activeProgrammeEnrollments(rows));
    expect(byChild.get('a')?.map((p) => p.id)).toEqual(['edu']);
    expect(byChild.get('b')?.map((p) => p.id)).toEqual(['edu', 'feed']);
  });

  it('matches anywhere, ignoring case and accents', () => {
    expect(findMatch('Stacy Wanjirũ Otieno', 'sta')).toEqual([0, 3]);
    expect(findMatch('Stacy Wanjirũ Otieno', 'WANJIRU')).toEqual([6, 13]);
    expect(findMatch('José', 'jose')).toEqual([0, 4]);
    expect(findMatch('Brian', 'xyz')).toBeNull();
  });

  it('suggests at most 8 people and never matches a withheld name', () => {
    const people = Array.from({ length: 12 }, (_, i) => ({ id: `${i}`, name: `Stacy ${i}`, searchTerms: [] }));
    expect(matchPeople(people, 'sta')).toHaveLength(8);
    const sponsored = [{ beneficiary: { id: 'x', consent_given: false, first_name: null, display_name: 'A sponsored child', beneficiary_code: 'UFN-1' } }];
    const list = toSearchPeople(sponsored, new Map());
    expect(list[0].name).toBe('Sponsored participant');
    expect(matchPeople(list, 'sponsored')).toHaveLength(0);
    expect(matchPeople(list, 'ufn-1')).toHaveLength(1);
  });

  it('gives a programme the same colour every time', () => {
    expect(programmeColourIndex('edu-123')).toBe(programmeColourIndex('edu-123'));
    expect(programmeColourIndex('edu-123')).toBeGreaterThanOrEqual(1);
    expect(programmeColourIndex('edu-123')).toBeLessThanOrEqual(8);
  });
});
