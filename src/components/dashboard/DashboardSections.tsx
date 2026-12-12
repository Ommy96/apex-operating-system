import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, RotateCcw, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { type beneficiaryFacts, compactMoney } from '@/lib/adminDashboard';
import { money } from '@/lib/donorMoney';
import { type useAdminDashboard } from '@/hooks/useAdminDashboard';

type ProgrammeRow = ReturnType<typeof useAdminDashboard>['rows'][number];
export function SectionError({ label, retry }: { label: string; retry: () => void }) {
  return <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm"><span>Could not load {label}.</span><Button variant="outline" size="sm" onClick={retry}><RotateCcw className="h-3.5 w-3.5" />Retry</Button></div>;
}
export function HealthTile({ label, icon: Icon, children, detail, loading, error, retry }: { label: string; icon: LucideIcon; children: ReactNode; detail: ReactNode; loading?: boolean; error?: boolean; retry: () => void }) {
  return <section className="min-w-0 rounded-lg border bg-card p-4"><div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-xs font-medium text-muted-foreground">{label}</h2><Icon className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.75} /></div>{error ? <SectionError label={label.toLowerCase()} retry={retry} /> : loading ? <div className="space-y-3"><Skeleton className="h-8 w-24" /><Skeleton className="h-4 w-full" /></div> : <><div className="text-2xl font-semibold leading-tight tabular-nums">{children}</div><div className="mt-3 text-xs text-muted-foreground">{detail}</div></>}</section>;
}
export function DataBar({ value, max }: { value: number; max: number }) {
  return <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, Math.max(0, max > 0 ? value / max * 100 : 0))}%` }} /></div>;
}
function FundingCell({ row, currency }: { row: ProgrammeRow; currency: string }) {
  const f = row.funding;
  if (!f) return <span className="text-xs text-muted-foreground">—</span>;
  const max = Math.max(row.required, f.received, f.allocated, f.spent, 1);
  const width = (value: number) => `${Math.min(100, Math.max(0, value / max * 100))}%`;
  const summary = `Received ${money(f.received, currency)} · Allocated ${money(f.allocated, currency)} · Spent ${money(f.spent, currency)}`;
  return <div className="min-w-0">
    <Tooltip>
      <TooltipTrigger asChild>
        <div tabIndex={0} aria-label={summary} className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <div className="relative h-3 w-full overflow-hidden rounded-full bg-muted">
            <div className="absolute inset-y-0 left-0 bg-primary/20" style={{ width: width(f.received) }} />
            <div className="absolute inset-y-0 left-0 bg-primary/55" style={{ width: width(f.allocated) }} />
            <div className="absolute inset-y-0 left-0 bg-primary" style={{ width: width(f.spent) }} />
          </div>
          <p className="mt-2 text-xs tabular-nums text-muted-foreground">{compactMoney(f.received, currency)} received</p>
        </div>
      </TooltipTrigger>
      <TooltipContent><p>Received: {money(f.received, currency)}</p><p>Allocated: {money(f.allocated, currency)}</p><p>Spent: {money(f.spent, currency)}</p></TooltipContent>
    </Tooltip>
    {f.unavailable.length > 0 && <p className="mt-1 text-[11px] text-warning">{f.unavailable.join(', ')} FX unavailable</p>}
  </div>;
}
export function ProgrammeTable({ rows, currency, financeVisible, beneficiariesVisible, indicatorsVisible, loading, error, retry }: { rows: ProgrammeRow[]; currency: string; financeVisible: boolean; beneficiariesVisible: boolean; indicatorsVisible: boolean; loading: boolean; error: boolean; retry: () => void }) {
  const max = Math.max(...rows.map(r => r.count), 1);
  if (error) return <SectionError label="programmes" retry={retry} />;
  if (loading) return <div className="space-y-4 py-3">{[0,1,2,3].map(i => <Skeleton key={i} className="h-16 w-full" />)}</div>;
  if (!rows.length) return null;
  return <section className="min-w-0"><div className="mb-4 flex items-center justify-between"><h2 className="text-base font-semibold">Programmes</h2><Link to="/programs-management" className="text-xs font-medium text-primary">View all <ArrowUpRight className="ml-1 inline h-3 w-3" /></Link></div><div className="hidden overflow-hidden rounded-lg border bg-card md:block"><table className="w-full table-fixed text-left text-sm"><thead className="border-b bg-muted/40 text-xs text-muted-foreground"><tr><th className="w-[28%] p-4 font-medium">Programme</th>{beneficiariesVisible && <th className="p-4 font-medium">Beneficiaries</th>}{financeVisible && <th className="w-[24%] p-4 font-medium">Funding · {currency}</th>}{indicatorsVisible && <th className="p-4 font-medium">Indicators</th>}<th className="p-4 font-medium">Next milestone</th></tr></thead><tbody>{rows.map(r => <tr key={r.id} className="border-b last:border-0 hover:bg-muted/30"><td className="p-4 align-top"><Link to={`/programs/dashboard/${r.id}`} className="block break-words font-medium text-foreground hover:text-primary">{r.name}<ArrowUpRight className="ml-1 inline h-3 w-3 text-muted-foreground" /></Link></td>{beneficiariesVisible && <td className="p-4 align-top"><p className="mb-2 tabular-nums">{r.count.toLocaleString()}</p><DataBar value={r.count} max={max} /></td>}{financeVisible && <td className="p-4 align-top"><FundingCell row={r} currency={currency} /></td>}{indicatorsVisible && <td className="p-4 align-top text-xs"><span className={r.indicatorCount ? 'text-foreground' : 'text-muted-foreground'}>{r.indicatorCount ? `${r.onTrack} of ${r.indicatorCount} on track` : 'Not set up'}</span></td>}<td className="p-4 align-top text-xs text-muted-foreground">{r.nextMilestone ? new Date(`${r.nextMilestone.due_date}T12:00:00`).toLocaleDateString('en-KE', { day: 'numeric', month: 'short' }) : '—'}</td></tr>)}</tbody></table></div><div className="grid gap-3 md:hidden">{rows.map(r => <article key={r.id} className="rounded-lg border bg-card p-4"><Link to={`/programs/dashboard/${r.id}`} className="flex items-start justify-between gap-2 font-medium"><span className="break-words">{r.name}</span><ArrowUpRight className="h-4 w-4 shrink-0 text-primary" /></Link>{beneficiariesVisible && <div className="my-3"><p className="mb-2 text-xs tabular-nums text-muted-foreground">{r.count} beneficiaries</p><DataBar value={r.count} max={max} /></div>}{financeVisible && <FundingCell row={r} currency={currency} />}<p className="mt-3 text-xs text-muted-foreground">{indicatorsVisible && (r.indicatorCount ? `${r.onTrack} of ${r.indicatorCount} indicators on track` : 'Indicators not set up')}{r.nextMilestone && ` · Milestone ${new Date(r.nextMilestone.due_date).toLocaleDateString('en-KE')}`}</p></article>)}</div></section>;
}
export function Demographics({ facts, canFixDob }: { facts: ReturnType<typeof beneficiaryFacts>; canFixDob: boolean }) {
  const maxBand = Math.max(...facts.bands.map(b => b.count),1);
  const genders = [{ label: 'Female', count: facts.gender.female }, { label: 'Male', count: facts.gender.male }, { label: 'Other / not recorded', count: facts.gender.other }];
  return <aside className="min-w-0 space-y-6"><section><h2 className="text-base font-semibold">Who we serve</h2><p className="mb-4 mt-1 text-xs text-muted-foreground tabular-nums">{facts.active.toLocaleString()} active beneficiaries</p><div className="space-y-3">{genders.map(g => <div key={g.label}><div className="mb-1.5 flex justify-between gap-2 text-xs"><span className="text-muted-foreground">{g.label}</span><span className="tabular-nums">{g.count} <span className="text-muted-foreground">({facts.active ? Math.round(g.count / facts.active * 100) : 0}%)</span></span></div><DataBar value={g.count} max={facts.active} /></div>)}</div><h3 className="mt-5 mb-3 text-xs font-medium text-muted-foreground">Age bands</h3><div className="space-y-2">{facts.bands.map(b => <div key={b.label} className="grid grid-cols-[40px_1fr_30px] items-center gap-2 text-xs"><span className="text-muted-foreground">{b.label}</span><DataBar value={b.count} max={maxBand} /><span className="text-right tabular-nums">{b.count}</span></div>)}</div>{facts.withoutDob > 0 && <p className="mt-3 text-xs text-muted-foreground">{canFixDob ? <Link to="/me/data-quality" className="text-primary hover:underline">{facts.withoutDob} without a date of birth</Link> : `${facts.withoutDob} without a date of birth`} · excluded from age bands</p>}</section>{facts.counties.length > 0 && <section className="border-t pt-5"><div className="mb-3 flex items-center justify-between"><h2 className="text-base font-semibold">Where</h2><Link to="/analytics" className="text-xs text-primary">Show all</Link></div>{facts.counties.slice(0,5).map(c => <div key={c.name} className="mb-3"><div className="mb-1.5 flex justify-between gap-2 text-xs"><span>{c.name}</span><span className="tabular-nums text-muted-foreground">{c.count}</span></div><DataBar value={c.count} max={facts.active} /></div>)}</section>}</aside>;
}
