/** Shared donor-portal display helpers: active enrolments, programme colours and search matching. */

export const ENROLMENT_STATUS = { ACTIVE: 'active' } as const;
export const PROGRAMME_PALETTE_SIZE = 8;

/** Active enrolments in live programmes: the single source for "which programmes is this child in". */
export function activeProgrammeEnrollments<T extends { status?: string | null; program_id?: string | null; program?: { id?: string; deleted_at?: string | null } | null }>(rows: T[] | null | undefined): T[] {
  return (rows || []).filter((e) =>
    !!e.program?.id && !e.program?.deleted_at &&
    (e.status || '').toLowerCase() === ENROLMENT_STATUS.ACTIVE.toLowerCase());
}

/** Stable colour slot from the programme id, so a programme has the same colour everywhere. */
export function programmeColourIndex(programmeId: string): number {
  let h = 0;
  for (let i = 0; i < programmeId.length; i++) h = (h * 31 + programmeId.charCodeAt(i)) >>> 0;
  return (h % PROGRAMME_PALETTE_SIZE) + 1;
}
export const programmeChipClass = (id: string) => `donor-prog-${programmeColourIndex(id)}`;
export const programmeBandClass = (id: string) => `donor-prog-band-${programmeColourIndex(id)}`;

/** Lowercase and strip accents, one character per input character so match indexes map back. */
export function foldForSearch(value: string): string {
  return Array.from(value || '').map((ch) => ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().charAt(0) || ch).join('');
}

/** Case/accent-insensitive "contains" match; returns [start, end) or null. */
export function findMatch(value: string | null | undefined, query: string): [number, number] | null {
  const q = foldForSearch(query.trim());
  if (!q || !value) return null;
  const i = foldForSearch(value).indexOf(q);
  return i < 0 ? null : [i, i + q.length];
}

export interface SearchablePerson { id: string; name: string; consented?: boolean; searchTerms: (string | null | undefined)[] }

/** Local filter for the suggestion list: matches anywhere in any name part or code. */
export function matchPeople<T extends SearchablePerson>(people: T[], query: string, limit = 8): T[] {
  if (!query.trim()) return [];
  const out: T[] = [];
  for (const p of people) {
    if ([p.consented === false ? null : p.name, ...p.searchTerms].some((t) => findMatch(t, query))) out.push(p);
    if (out.length >= limit) break;
  }
  return out;
}

/** beneficiary id → distinct active programmes, from active enrolments only. */
export function programmesByChildFrom(activeEnrollments: any[]): Map<string, { id: string; name: string }[]> {
  const map = new Map<string, { id: string; name: string }[]>();
  for (const e of activeEnrollments || []) {
    const list = map.get(e.beneficiary_id) || [];
    if (!list.some((p) => p.id === e.program.id)) list.push({ id: e.program.id, name: e.program.name });
    map.set(e.beneficiary_id, list);
  }
  return map;
}

/** Suggestion entries; a non-consented child carries no name, only its code. */
export function toSearchPeople(sponsored: any[], byChild: Map<string, { id: string; name: string }[]>, now = new Date()) {
  return (sponsored || []).filter((bd) => bd.beneficiary).map((bd) => {
    const b = bd.beneficiary;
    const consented = !!b.consent_given && !!b.first_name;
    const dob = b.date_of_birth ? new Date(b.date_of_birth) : null;
    let age: number | null = null;
    if (dob && !Number.isNaN(dob.getTime())) {
      age = now.getFullYear() - dob.getFullYear();
      if (now.getMonth() < dob.getMonth() || (now.getMonth() === dob.getMonth() && now.getDate() < dob.getDate())) age--;
    }
    return {
      id: b.id as string, consented, photoUrl: (b.photo_url ?? null) as string | null, code: (b.beneficiary_code ?? null) as string | null,
      name: consented ? String(b.display_name) : 'Sponsored participant', age,
      programmes: byChild.get(b.id) || [], searchTerms: [b.beneficiary_code],
    };
  });
}

export const DONOR_NAME_DISPLAY = { FIRST_NAME: 'first_name', FULL_NAME: 'full_name' } as const;
export type DonorNameDisplay = typeof DONOR_NAME_DISPLAY[keyof typeof DONOR_NAME_DISPLAY];
