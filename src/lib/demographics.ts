import { differenceInYears } from 'date-fns';
import { normaliseStatus } from '@/lib/statusHelpers';
export const AGE_BANDS = [
  { label: '0–5', min: 0, max: 5 }, { label: '6–12', min: 6, max: 12 },
  { label: '13–17', min: 13, max: 17 }, { label: '18–24', min: 18, max: 24 }, { label: '25+', min: 25, max: Infinity },
] as const;
export function ageFromDob(dob: string | null, today = new Date()): number | null {
  if (!dob) return null;
  const age = differenceInYears(today, new Date(dob));
  return Number.isFinite(age) && age >= 0 ? age : null;
}
export function summariseDemographics(rows: { gender: string | null; date_of_birth: string | null }[], today = new Date()) {
  const gender = { female: 0, male: 0, other: 0 };
  const bands = AGE_BANDS.map(b => ({ label: b.label, count: 0 }));
  let unknownAge = 0;
  for (const row of rows) {
    const g = normaliseStatus(row.gender);
    if (['female','f'].includes(g)) gender.female++;
    else if (['male','m'].includes(g)) gender.male++;
    else gender.other++;
    const age = ageFromDob(row.date_of_birth, today);
    if (age === null) { unknownAge++; continue; }
    const index = AGE_BANDS.findIndex(b => age >= b.min && age <= b.max);
    if (index >= 0) bands[index].count++;
  }
  return { gender, bands, unknownAge, total: rows.length };
}
