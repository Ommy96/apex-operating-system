import { format } from 'date-fns';

/** Shape returned by the get_sponsor_profile_pack RPC (already consent-masked and scope-checked server-side). */
export interface SponsorProfilePack {
  organization: {
    name: string; logo_url: string | null; primary_color: string | null; description: string | null;
    place: string | null; term_months: number | null;
  };
  child: {
    id: string; consented: boolean; name: string | null; first_name: string | null; photo_path: string | null;
    date_of_birth: string | null; gender: string | null; tagline: string | null; bio: string | null; bio_updated_at: string | null;
  };
  programmes: string[];
  joined: { date: string | null; programme: string | null };
  progression: { date: string; grade: string | null; level: string | null }[];
  updates: { date: string; title: string | null; content: string | null }[];
  needs_met: string[];
  allocated: string[];
  needs_open: string[];
  monthly_cost: number | null;
  currency: string | null;
}

export const TAGLINE_MAX = 80;

export interface JourneyRow { label: string; text: string; bold?: boolean }

const yearOf = (d: string | null | undefined) => (d ? new Date(d).getFullYear() : null);
const tidy = (s: string | null | undefined) => (s || '').trim();
const pretty = (s: string | null | undefined) => tidy(s).replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

/** Timeline rows; rows without real data are left out — never filler. */
export function journeyRows(pack: SponsorProfilePack): JourneyRow[] {
  const rows: JourneyRow[] = [];
  const orgName = pack.organization.name;
  if (pack.joined.date) {
    const prog = pack.joined.programme ? ` ${pack.joined.programme}` : '';
    rows.push({ label: String(yearOf(pack.joined.date)), text: `Joined the ${orgName}${prog} programme in ${format(new Date(pack.joined.date), 'MMMM yyyy')}` });
  }
  const latest = [...pack.updates].filter((u) => tidy(u.content)).sort((a, b) => +new Date(b.date) - +new Date(a.date))[0];
  const byYear = new Map<number, string[]>();
  for (const p of pack.progression) {
    const y = yearOf(p.date); const g = [pretty(p.level), tidy(p.grade)].filter(Boolean).join(' · ');
    if (y && g) byYear.set(y, [...(byYear.get(y) || []), `Moved to ${g}`]);
  }
  for (const u of pack.updates) {
    if (u === latest) continue;
    const y = yearOf(u.date); const t = tidy(u.title);
    if (y && t) byYear.set(y, [...(byYear.get(y) || []), t]);
  }
  [...byYear.keys()].sort((a, b) => a - b).forEach((y) => rows.push({ label: String(y), text: byYear.get(y)!.join('. ') }));
  if (latest) rows.push({ label: `Latest update (${yearOf(latest.date)}):`, text: tidy(latest.content), bold: true });
  return rows;
}

/** "KES 21,185 per term keeps Samson in school"; per month unless the org set a term length; null without a cost. */
export function costLine(pack: SponsorProfilePack): string | null {
  const m = Number(pack.monthly_cost);
  if (!pack.monthly_cost || !Number.isFinite(m) || m <= 0) return null;
  const term = pack.organization.term_months;
  const amount = Math.round(term ? m * term : m).toLocaleString('en-KE');
  const who = pack.child.first_name || 'a child';
  return `${pack.currency || 'KES'} ${amount} per ${term ? 'term' : 'month'} keeps ${who} in school`;
}

export function supportReceived(pack: SponsorProfilePack): string[] {
  return [...new Set([...pack.needs_met, ...pack.allocated].map(tidy).filter(Boolean))];
}

/** "19 years (born 14 April 2007)"; age alone without a date of birth (the pack masks DOB without consent). */
export function ageWithBirth(age: number | null, dob: string | null | undefined): string {
  if (age == null) return '';
  const d = dob ? new Date(`${dob.slice(0, 10)}T00:00:00`) : null;
  return d && !Number.isNaN(+d) ? `${age} years (born ${format(d, 'd MMMM yyyy')})` : `${age} years`;
}

export function profileFileName(pack: SponsorProfilePack, now = new Date()): string {
  const base = (pack.child.name || 'Sponsored_Child').trim().replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_|_$/g, '');
  return `${base}_Sponsorship_Profile_${format(now, 'yyyy-MM')}.pdf`;
}
