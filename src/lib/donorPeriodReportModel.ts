import { format } from 'date-fns';
import { money } from './donorMoney';
import {
  balanceValue, cell, formatTotals, inKind, NONE_IN_PERIOD, spendingByPurpose, tileValue, totalsOf,
  type PeriodReport, type SpentRow,
} from './donorPeriodReport';

export interface Tile { label: string; value: string; allTime: string }
export interface Section { title: string; note?: string; headers: string[]; rows: string[][]; empty: string }
export interface ReportModel { title: string; subtitle: string; tiles: Tile[]; sections: Section[]; closing?: string }

const d = (v: string | null | undefined) => (v ? format(new Date(`${v.slice(0, 10)}T00:00:00`), 'd MMM yyyy') : '—');

/** One model feeds the screen, the PDF and the Excel file, so all three always match. */
export function buildReportModel(r: PeriodReport, currency: string, programmeName?: string): ReportModel {
  const P = r.period; const m = r.money; const lines = r.sections.line_items;
  const scopeTitle = r.scope === 'beneficiary' ? `Sponsorship report — ${r.subject?.name || 'Sponsored child'}`
    : r.scope === 'programme' ? `Programme report — ${programmeName || r.programmes?.[0]?.name || 'Programme'}` : 'Portfolio report';
  const model: ReportModel = {
    title: scopeTitle,
    subtitle: `${d(P.start)} – ${d(P.end)}${r.donor_name ? ` · Prepared for ${r.donor_name}` : ''}`,
    tiles: [], sections: [],
  };

  if (m) {
    const basis = m.spent_basis;
    model.tiles = [
      { label: 'Received', value: tileValue(m.received, currency, P), allTime: tileValue(m.received, currency) },
      { label: 'Allocated', value: tileValue(m.allocated, currency, P), allTime: tileValue(m.allocated, currency) },
      { label: basis === 'child' ? 'Spent' : 'Spent (programme-wide)', value: tileValue(m.spent, currency, P), allTime: tileValue(m.spent, currency) },
      { label: 'Balance', value: balanceValue(m.allocated, m.spent, basis, currency, P), allTime: balanceValue(m.allocated, m.spent, basis, currency) },
    ];
    const groups = spendingByPurpose(m.spent as SpentRow[], currency, P);
    model.sections.push(lines ? {
      title: 'What the money paid for',
      note: basis === 'child' ? undefined : 'Spending is programme-wide, not only from your contributions.',
      headers: ['Purpose', 'Date', 'Item', 'Amount'],
      rows: groups.flatMap((g) => g.lines.map((l) => [g.purpose, d(l.date), [l.label, inKind(l)].filter(Boolean).join(' · ') || '—',
        Number(l.amount) > 0 ? formatTotals(totalsOf([l], currency)) : 'In kind'])),
      empty: 'No spending or deliveries were recorded in this period.',
    } : {
      title: 'What the money paid for', note: basis === 'child' ? undefined : 'Spending is programme-wide, not only from your contributions.',
      headers: ['Purpose', 'Total'], rows: groups.map((g) => [g.purpose, g.total.size ? formatTotals(g.total) : 'In kind']),
      empty: 'No spending or deliveries were recorded in this period.',
    });
    if (r.scope === 'portfolio' && r.programme_money) {
      const name = (id: string) => r.programmes?.find((p) => p.id === id);
      model.sections.unshift({
        title: 'By programme', note: 'Spent is programme-wide.',
        headers: ['Programme', 'Children', 'Received', 'Allocated', 'Spent', 'Balance'],
        rows: r.programme_money.map((p) => [name(p.id)?.name || 'Programme', cell(name(p.id)?.children),
          tileValue(p.received, currency, P), tileValue(p.allocated, currency, P), tileValue(p.spent, currency, P), balanceValue(p.allocated, p.spent, 'programme_wide', currency, P)]),
        empty: 'No programmes in your portfolio.',
      });
    }
  }

  if (r.scope === 'beneficiary' && r.sections.impact) {
    const first = r.subject?.first_name || 'this child';
    model.sections.unshift({
      title: 'Programmes', headers: ['Programme', 'Enrolled', 'Status', 'In this period'],
      rows: (r.programmes || []).map((p) => [p.name, d(p.enrolled), p.status || '—', p.joined_in_period ? 'Joined' : p.left_in_period ? `Left ${d(p.exit)}` : '—']),
      empty: 'Not enrolled in a programme during this period.',
    });
    const s = r.services || {};
    model.sections.push({
      title: 'Services delivered', headers: ['Service', 'Date'],
      rows: [...(s.visits || []).map((v: any) => [v.kind, d(v.date)]), ...(s.activities || []).map((a: any) => [`Attended: ${a.name}`, d(a.date)]),
        ...(s.case_follow_ups ? [[`Case follow-ups (${s.case_follow_ups})`, '—']] : [])],
      empty: 'No visits, activities or follow-ups were recorded in this period.',
    });
    const e = r.education || {}; const res = e.results || [];
    const rows: string[][] = [];
    res.forEach((x: any, i: number) => {
      if (!x.in_period) return;
      const prev = res[i - 1];
      rows.push([`${x.term} ${x.year}`, x.grade || '—', x.marks != null ? `${x.marks}${x.out_of ? ` / ${x.out_of}` : ''}` : '—', prev ? `${prev.grade || prev.marks || '—'} (${prev.term} ${prev.year})` : '—']);
    });
    (e.progression || []).forEach((p: any) => rows.push([`Progression ${d(p.date)}`, p.to || '—', p.repeating ? 'Repeating' : '—', p.from || '—']));
    if (e.attendance != null) rows.push(['School attendance', `${e.attendance}%`, '—', '—']);
    model.sections.push({ title: 'Education progress', headers: ['Term', 'Grade', 'Score', 'Previous'], rows, empty: 'No academic results were recorded in this period.' });
    const n = r.needs || { met: [], open: [] };
    const open = totalsOf((n.open || []).filter((x: any) => x.amount).map((x: any) => ({ date: null, amount: x.amount, currency: x.currency })), currency);
    model.sections.push({
      title: 'Needs', headers: ['Need', 'Status', 'Amount'],
      rows: [...(n.met || []).map((x: any) => [x.label, `Met ${d(x.date)}`, x.amount ? money(Number(x.amount), x.currency) : '—']),
        ...(n.open || []).map((x: any) => [x.label, 'Outstanding', x.amount ? money(Number(x.amount), x.currency) : 'Cost not set']),
        ...(open.size ? [['Total outstanding', '', formatTotals(open)]] : [])],
      empty: 'No needs were met in this period and none are outstanding.',
    });
    const sh = r.shared || {};
    model.sections.push({
      title: 'Updates and documents shared', headers: ['Title', 'Type', 'Date'],
      rows: [...(sh.updates || []).map((u: any) => [u.title, 'Update', d(u.date)]), ...(sh.documents || []).map((u: any) => [u.title, 'Document', d(u.date)])],
      empty: 'Nothing was shared in this period.',
    });
    model.closing = `For ${first}'s full story and background, download their profile.`;
  }

  if (r.scope !== 'beneficiary' && r.sections.impact) {
    const re = r.reach || {};
    if (r.scope === 'programme') {
      model.sections.push({
        title: 'Reach', note: 'Groups under 5 are shown as <5 to protect privacy.', headers: ['Measure', 'Children'],
        rows: [['Reached in the period', cell(re.reached)], ['New enrolments', cell(re.new)], ['Exits', cell(re.exits)],
          ...(re.gender || []).map((g: any) => [`Gender: ${g.label}`, cell(g.n)]), ...(re.age || []).map((g: any) => [`Age ${g.label}`, cell(g.n)])],
        empty: 'No children were enrolled in this period.',
      });
    }
    const a = r.activities || {};
    model.sections.push({
      title: r.scope === 'programme' ? 'Activities and services' : 'Services delivered', headers: ['Measure', 'Count'],
      rows: [['Activities held', String(a.held ?? 0)], ['Attendances', String(a.attendance ?? 0)], ['Visits made', String(a.visits ?? 0)]].filter(([, v]) => v !== '0'),
      empty: 'No activities or visits were recorded in this period.',
    });
    model.sections.push({
      title: 'Results', headers: ['Indicator', 'Result', 'Target', 'Period'],
      rows: (r.results || []).map((x) => [x.name, `${x.current ?? 'Unavailable'} ${x.unit || ''}`.trim(), x.target != null ? String(x.target) : '—', `${d(x.start)} – ${d(x.end)}`]),
      empty: 'No results have been signed off for this period.',
    });
    if (r.scope === 'programme') {
      model.sections.push({
        title: 'Stories and updates', headers: ['Title', 'Date'],
        rows: [...(r.stories || []).map((s) => [s.title, d(s.date)]), ...(r.updates_count ? [[`Approved child updates (${r.updates_count})`, '—']] : [])],
        empty: 'No stories or updates were approved in this period.',
      });
    }
  }
  return model;
}
export { NONE_IN_PERIOD };
