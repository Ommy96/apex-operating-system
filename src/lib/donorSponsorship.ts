export const SPONSOR_STATUS = { ACTIVE: 'active' } as const;
export const MILESTONE_KIND = { BIRTHDAY: 'birthday', ANNIVERSARY: 'anniversary' } as const;
export const STORY_STATUS = { PUBLISHED: 'published' } as const;
export function statusIs(value: string | null | undefined, expected: string) {
  return (value || '').toLowerCase() === expected.toLowerCase();
}

/** Relationships define people; receipt rows are attached, never rendered as people. */
export function sponsoredPeople(relationships: any[], receipts: any[]) {
  const people = new Map<string, any>();
  for (const relationship of relationships) {
    const b = relationship.beneficiary;
    if (!b || relationship.ended_on || !statusIs(relationship.status, SPONSOR_STATUS.ACTIVE)) continue;
    const existing = people.get(b.id);
    const start = relationship.start_date_verified && relationship.started_on ? relationship.started_on : null;
    if (existing) {
      if (start && (!existing.started_on || start < existing.started_on)) existing.started_on = start;
      continue;
    }
    const rows = receipts.filter(r => r.beneficiary_id === b.id);
    people.set(b.id, {
      id: b.id, started_on: start, donation_date: start,
      program_id: rows.find(r => r.program_id)?.program_id ?? null,
      program_ids: [...new Set(rows.map(r => r.program_id).filter(Boolean))],
      receipts: rows,
      beneficiary: { ...b, display_name: b.consent_given ? b.first_name : 'A sponsored child',
        first_name: b.consent_given ? b.first_name : null, bio: b.consent_given ? b.bio : null,
        photo_url: b.consent_given ? b.photo_url : null },
    });
  }
  return [...people.values()];
}

export function anniversaryDate(start: string | null, now: Date) {
  if (!start) return null;
  const parsed = new Date(`${start.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime()) || parsed > now) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const next = new Date(now.getFullYear(), parsed.getMonth(), parsed.getDate());
  if (next < today) next.setFullYear(next.getFullYear() + 1);
  const daysAway = Math.round((next.getTime() - today.getTime()) / 86400000);
  return daysAway <= 30 && next.getFullYear() > parsed.getFullYear() ? { date: next, daysAway } : null;
}