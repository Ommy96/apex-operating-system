import { useState } from 'react';
import { format } from 'date-fns';
import { motion, useReducedMotion } from 'framer-motion';
import { useAuth } from '@/hooks/useAuth';
import { useDonorLanding } from '@/hooks/useDonorLanding';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogTitle, DialogHeader, DialogDescription } from '@/components/ui/dialog';
import { AnimatedNumber } from '@/components/motion/AnimatedNumber';
import { StaggerGrid } from '@/components/motion/StaggerGrid';
import { programmeBandClass } from '@/lib/donorPortalDisplay';
import { isInstitutionalDonor, programmeChildrenLabel, REPORT_PACK_STATUS, type OverviewProgramme } from '@/lib/donorOverview';
import { LANDING_TAB, STORY_FILTER, VISIT_UPDATE_TYPES, REQUEST_LABELS, isNewItem, programmeOrder, thisMonth, type LandingPeriod } from '@/lib/donorLanding';
import { inPeriod, totalsOf, formatTotals, type PeriodReport } from '@/lib/donorPeriodReport';
import { money } from '@/lib/donorMoney';
import { DUR, EASE_OUT } from '@/lib/motion';
import { ArrowRight, HeartHandshake, Building2, CalendarClock, Mail, Phone } from 'lucide-react';
import { DonorLandingMoney } from './DonorLandingMoney';
import { DonorPortrait } from './DonorPortrait';
import { DonorPhotoStrip, useLandingPhotos } from './DonorLandingPhotos';

export interface LandingNavigation { filter?: string; since?: string; focus?: string }
export function ProgrammeMoneyBar({ report, id, currency, period }: { report?: PeriodReport; id: string; currency: string; period: { start: string; end: string } }) {
  const p = report?.programme_money?.find(p => p.id === id);
  const rows = [p?.received || [], p?.allocated || [], p?.spent || []];
  const sums = rows.map(r => totalsOf(r, currency, period));
  const max = Math.max(1, ...sums.map(s => s.get(currency.toUpperCase()) || 0));
  return <div className="space-y-3"><div className="flex h-2 gap-1 overflow-hidden rounded-sm bg-muted" aria-hidden="true">{sums.map((s,i) => <div key={i} className={['bg-donor-link','bg-donor-warm','bg-primary'][i]} style={{ flexGrow: (s.get(currency.toUpperCase()) || 0) / max }} />)}</div>
    <dl className="grid grid-cols-3 gap-2">{sums.map((s,i) => <div key={i}><dt className="text-sm text-donor-secondary">{['Received','Allocated','Spent'][i]}</dt><dd className="mt-1 break-words text-sm font-semibold text-donor-heading">{s.size ? formatTotals(s) : '—'}</dd></div>)}</dl></div>;
}
export function InstitutionDashboard({ period, onNavigate, onSelectChild }: { period: LandingPeriod; onNavigate: (tab: string, programmeId?: string, options?: LandingNavigation) => void; onSelectChild: (id: string) => void }) {
  const l = useDonorLanding(period); const { user } = useAuth(); const reduced = useReducedMotion();
  const [openProgramme,setOpenProgramme] = useState<OverviewProgramme | null>(null);
  const stories = (l.impactStories || []).filter((s: any) => inPeriod(s.published_at,l.dates.start,l.dates.end));
  const people = (l.sponsoredBeneficiaries || []).map((r: any) => r.beneficiary).filter(Boolean);
  const photos = useLandingPhotos(l.donorAccount?.id, stories, people);
  if (l.overview.isLoading) return <div className="space-y-6"><Skeleton className="h-64" /><div className="grid gap-4 sm:grid-cols-3">{[0,1,2].map(i => <Skeleton key={i} className="h-56" />)}</div></div>;
  if (!l.overview.data || l.overview.error) return <p role="alert" className="text-sm text-destructive">Your overview could not be loaded. Try Refresh in your account menu.</p>;
  const o = l.overview.data; const institutional = isInstitutionalDonor(l.donorAccount?.donor_type);
  const updates = (l.activity.data?.updates || []).filter(u => inPeriod(u.date,l.dates.start,l.dates.end));
  const requests = (l.activity.data?.requests || []).filter(r => inPeriod(r.date,l.dates.start,l.dates.end));
  const previous = l.seen.data?.previous;
  const changes = [{ count: updates.filter(u => !(VISIT_UPDATE_TYPES as readonly string[]).includes(u.update_type.toLowerCase()) && isNewItem(u.date,previous)).length, singular: 'new update', plural: 'new updates', filter: STORY_FILTER.UPDATES },
    { count: stories.filter((s: any) => isNewItem(s.published_at,previous)).length, singular: 'new story', plural: 'new stories', filter: STORY_FILTER.STORIES },
    { count: requests.filter(r => isNewItem(r.answered_at,previous)).length, singular: 'request answered', plural: 'requests answered', filter: STORY_FILTER.VISITS }].filter(c => c.count);
  const programmes = programmeOrder(o.programmes,l.report.data,l.currency,l.dates);
  const unfunded = l.access?.money_summary && l.report.data ? programmes.filter(p => !l.report.data?.programme_money?.find(x => x.id===p.id)?.allocated.some(a => inPeriod(a.date,l.dates.start,l.dates.end))).length : 0;
  const received = l.report.data?.money ? totalsOf(l.report.data.money.received,l.currency,l.dates) : new Map<string,number>();
  const scheduled = (l.activity.data?.requests || []).filter(r => r.scheduled_date && r.scheduled_date.slice(0,10)>l.dates.end);
  const due = o.reports.filter(r => r.period_end && r.period_end>=l.dates.end && !Object.values(REPORT_PACK_STATUS).includes((r.status || '').toLowerCase() as any));
  const milestones = !institutional ? l.milestones.filter(m => thisMonth(format(m.date,'yyyy-MM-dd'),new Date())) : [];
  const latestVisit = updates.filter(u => (VISIT_UPDATE_TYPES as readonly string[]).includes(u.update_type.toLowerCase())).sort((a,b) => b.date.localeCompare(a.date))[0];
  const featured: any = latestVisit && (!stories[0] || latestVisit.date>stories[0].published_at) ? { ...latestVisit, story_text: latestVisit.content, isVisit: true } : stories[0]; const featuredPhoto = photos.data?.find(p => p.key===featured?.id);
  const memberName = (user?.user_metadata?.full_name || user?.user_metadata?.name || '').split(' ')[0];
  const welcome = institutional ? l.donorAccount?.name || l.donorAccount?.donor_name : memberName || l.donorAccount?.name || l.donorAccount?.donor_name;
  const goStories = (filter: string, focus?: string, since?: string) => onNavigate(LANDING_TAB.STORIES,undefined,{ filter, focus, since });
  return <div className="space-y-8">
    <motion.section initial={reduced ? false : {opacity:0,y:12}} animate={{opacity:1,y:0}} transition={{duration:DUR.entrance,ease:EASE_OUT}} className="space-y-6 border-b border-border pb-8">
      <div className="flex items-center gap-2 text-sm font-medium text-donor-link"><HeartHandshake className="h-5 w-5" /> Your partnership, in focus</div>
      <div><h1 className="break-words text-3xl font-bold text-donor-heading sm:text-4xl">Welcome back{welcome ? `, ${welcome}` : ''}.</h1><p className="mt-3 text-base text-donor-secondary">Here is what your support has made possible in {o.year}.</p></div>
      {institutional ? <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
        {o.children>0 && <div><p className="text-sm text-donor-secondary">Children supported</p><p className="mt-2 text-3xl font-semibold text-donor-heading"><AnimatedNumber value={o.children} /></p></div>}
        {o.programmes.length>0 && <div><p className="text-sm text-donor-secondary">Programmes</p><p className="mt-2 text-3xl font-semibold text-donor-heading"><AnimatedNumber value={o.programmes.length} /></p></div>}
        {l.access?.money_summary && received.size>0 && <div><p className="text-sm text-donor-secondary">Received this period</p>{[...received].map(([c,v]) => <p key={c} className="mt-2 break-words text-2xl font-semibold text-donor-heading"><AnimatedNumber value={v} format={n => money(n,c)} /></p>)}</div>}
        {o.visits>0 && <div><p className="text-sm text-donor-secondary">Visits this period</p><p className="mt-2 text-3xl font-semibold text-donor-heading"><AnimatedNumber value={o.visits} /></p></div>}
      </div> : l.access?.children && <div className="flex gap-4 overflow-x-auto pb-2">{people.slice(0,6).map((b: any) => <div key={b.id} className="flex min-w-[270px] max-w-sm items-center gap-4"><div className="w-24 shrink-0"><DonorPortrait photoPath={b.photo_url} consented={b.consent_given} name={b.display_name} compact /></div><div><h2 className="text-lg font-semibold text-donor-heading">{b.display_name || 'Sponsored child'}</h2><p className="mt-1 text-sm text-donor-secondary">{l.programmes.filter(p => p.beneficiaryIds.includes(b.id)).map(p => p.name).join(' · ')}</p><Button variant="link" className="px-0 text-donor-link" onClick={() => onSelectChild(b.id)}>View profile <ArrowRight className="ml-2 h-4 w-4" /></Button></div></div>)}</div>}
      <p className="text-sm text-donor-secondary">Current sponsorships · Activity and money: {samePeriodStart(l.dates.start)} – {format(new Date(l.dates.end),'d MMM yyyy')}</p>
      <DonorPhotoStrip photos={photos.data || []} />
    </motion.section>
    <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
      <div className="min-w-0 space-y-8">
        {l.activity.error && <p role="alert" className="text-sm text-destructive">Could not load recent updates and requests.</p>}
        {l.report.error && <p role="alert" className="text-sm text-destructive">Could not load funding figures.</p>}
        <section className="space-y-3"><h2 className="text-xl font-semibold text-donor-heading">Since your last visit</h2>{l.seen.isLoading || l.activity.isLoading ? <Skeleton className="h-10" /> : l.seen.error || l.activity.error ? <p role="alert" className="text-sm text-destructive">Could not check what is new since your last visit.</p> : !previous ? <p className="text-sm text-donor-secondary">Welcome — here is everything so far.</p> : changes.length ? <div className="flex flex-wrap gap-2">{changes.map(c => <Button key={c.filter} variant="outline" className="gap-2" onClick={() => goStories(c.filter,undefined,previous)}>{c.count} {c.count===1 ? c.singular : c.plural}<ArrowRight className="h-4 w-4" /></Button>)}</div> : <p className="text-sm text-donor-secondary">You're all caught up.</p>}</section>
        {featured && l.access?.impact && <section className="space-y-4 border-y border-border py-6"><h2 className="text-xl font-semibold text-donor-heading">From your community</h2>{featuredPhoto && <img src={featuredPhoto.url} alt={featured.title} loading="lazy" className="aspect-[16/7] w-full rounded-lg object-cover" />}<h3 className="text-xl font-semibold text-donor-heading">{featured.title}</h3><p className="line-clamp-2 text-sm leading-relaxed text-donor-secondary">{featured.story_text}</p><Button variant="link" className="p-0 text-donor-link" onClick={() => goStories(featured.isVisit ? STORY_FILTER.VISITS : STORY_FILTER.STORIES,featured.id)}>Read the story <ArrowRight className="ml-2 h-4 w-4" /></Button></section>}
        <section className="space-y-4"><h2 className="flex items-center gap-2 text-xl font-semibold text-donor-heading"><Building2 className="h-5 w-5 text-donor-link" />Programmes you support</h2>
          {unfunded>0 && <p className="text-sm text-donor-secondary">Funding has not been allocated yet for {unfunded} {unfunded===1?'programme':'programmes'}. Progress will appear here as it is recorded.</p>}
          {l.access?.money_summary && <p className="text-sm text-donor-secondary">Spent reflects programme-wide spending, not only your contributions.</p>}
          <StaggerGrid className={institutional ? 'grid gap-4 sm:grid-cols-2' : 'flex gap-3 overflow-x-auto pb-2'}>{programmes.map(p => <Button key={p.id} variant="outline" onClick={() => setOpenProgramme(p)} className={`group block h-auto ${institutional ? 'min-h-40 w-full' : 'min-w-[220px] max-w-[280px]'} overflow-hidden whitespace-normal rounded-lg border-border bg-card p-0 text-left transition-transform hover:-translate-y-1 motion-reduce:transform-none motion-reduce:transition-none`}>
            <div className={`h-1 w-full ${programmeBandClass(p.id)}`} /><div className="space-y-4 p-5"><h3 className="text-lg font-semibold text-donor-heading">{p.name}</h3><p className="text-sm text-donor-secondary">{programmeChildrenLabel(p.children,o.minimum_cell)}</p>
            {institutional && l.access?.money_summary && <ProgrammeMoneyBar report={l.report.data} id={p.id} currency={l.currency} period={l.dates} />}
            {p.last_update && inPeriod(p.last_update,l.dates.start,l.dates.end) && <p className="text-sm text-donor-secondary">Latest update · {format(new Date(p.last_update),'d MMM yyyy')}{stories.find((s: any) => s.program_id===p.id)?.title ? ` · ${stories.find((s: any) => s.program_id===p.id)?.title}` : ''}</p>}
            {l.results.data?.filter(r => r.snapshot?.program_ids?.includes(p.id) && r.period_start>=l.dates.start && r.period_end<=l.dates.end && r.snapshot.current!=null).slice(0,1).map(r => <div key={r.id} className="space-y-2"><p className="text-sm text-donor-secondary">Key indicator · {r.snapshot.name}</p><p className="text-sm font-semibold text-donor-heading">{r.snapshot.current} {r.snapshot.unit}{r.snapshot.target!=null ? ` / ${r.snapshot.target} target` : ''}</p>{Number(r.snapshot.target)>0 && <progress className="h-2 w-full accent-primary" max={Number(r.snapshot.target)} value={Math.max(0,Number(r.snapshot.current))} aria-label={r.snapshot.name} />}</div>)}
          </div></Button>)}</StaggerGrid>
          {!programmes.length && <p className="text-sm text-donor-secondary">Programmes will appear when the organisation records enrolments for your sponsored children.</p>}
        </section>
      </div>
      <aside className="min-w-0 space-y-7 lg:border-l lg:border-border lg:pl-7">
        {l.access?.money_summary && <DonorLandingMoney report={l.report.data} loading={l.report.isLoading} currency={l.currency} period={l.dates} onOpen={l.access.money ? () => onNavigate(LANDING_TAB.MONEY) : undefined} />}
        {(due.length || scheduled.length || milestones.length)>0 && <section className="space-y-3"><h2 className="flex items-center gap-2 text-lg font-semibold text-donor-heading"><CalendarClock className="h-5 w-5 text-donor-warm" />Coming up</h2><ul className="divide-y divide-border">{due.slice(0,3).map(r => <li key={r.id} className="py-3 text-sm"><Button variant="link" className="h-auto whitespace-normal p-0 text-left text-donor-heading" onClick={() => onNavigate(LANDING_TAB.REPORTS)}>{r.title}</Button><p className="mt-1 text-donor-secondary">Period ends {r.period_end}</p></li>)}{scheduled.slice(0,3).map(r => <li key={r.id} className="py-3 text-sm"><Button variant="link" className="h-auto p-0 text-donor-heading" onClick={() => goStories(STORY_FILTER.VISITS,r.id)}>Scheduled visit</Button><p className="mt-1 text-donor-secondary">{r.scheduled_date?.slice(0,10)}</p></li>)}{milestones.map(m => <li key={`${m.kind}-${m.beneficiaryId}`} className="py-3 text-sm text-donor-heading">{m.name} · {m.kind}<p className="mt-1 text-donor-secondary">{format(m.date,'d MMM yyyy')}</p></li>)}</ul></section>}
        {requests.length>0 && <section className="space-y-3"><h2 className="text-lg font-semibold text-donor-heading">Your requests</h2><ul className="divide-y divide-border">{requests.slice(0,4).map(r => <li key={r.id} className="space-y-2 py-3"><div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm text-donor-heading">{r.request_kind.replace(/_/g,' ')}</span><Badge variant="secondary">{REQUEST_LABELS[r.status.toLowerCase()] || r.status}</Badge></div><p className="text-sm text-donor-secondary">{format(new Date(r.date),'d MMM yyyy')}</p><Button variant="link" className="h-auto p-0 text-sm text-donor-link" onClick={() => goStories(STORY_FILTER.VISITS,r.id)}>View request <ArrowRight className="ml-2 h-3 w-3" /></Button></li>)}</ul></section>}
        {l.contact.data && (l.contact.data.name || l.contact.data.email || l.contact.data.general_email || l.contact.data.phone) && <section className="space-y-3 border-t border-border pt-5"><h2 className="text-lg font-semibold text-donor-heading">Your contact at {l.contact.data.organization}</h2>{l.contact.data.name && <p className="font-medium text-donor-heading">{l.contact.data.name}</p>}{l.contact.data.role && <p className="text-sm text-donor-secondary">{l.contact.data.role}</p>}{(l.contact.data.email || l.contact.data.general_email) && <a className="flex items-center gap-2 break-all text-sm text-donor-link" href={`mailto:${l.contact.data.email || l.contact.data.general_email}`}><Mail className="h-4 w-4 shrink-0" />{l.contact.data.name ? l.contact.data.email || l.contact.data.general_email : 'Contact us'}</a>}{l.contact.data.phone && <a className="flex items-center gap-2 text-sm text-donor-link" href={`tel:${l.contact.data.phone.replace(/[^+\d]/g,'')}`}><Phone className="h-4 w-4" />{l.contact.data.phone}</a>}</section>}
      </aside>
    </div>
    <Dialog open={!!openProgramme} onOpenChange={v => !v && setOpenProgramme(null)}><DialogContent className="donor-theme"><DialogHeader><DialogTitle>{openProgramme?.name}</DialogTitle><DialogDescription>{openProgramme?.description || (openProgramme ? programmeChildrenLabel(openProgramme.children,o.minimum_cell) : '')}</DialogDescription></DialogHeader>{openProgramme && <div className="space-y-4">{l.access?.money_summary && <ProgrammeMoneyBar report={l.report.data} id={openProgramme.id} currency={l.currency} period={l.dates} />}<Button onClick={() => { const id=openProgramme.id; setOpenProgramme(null); onNavigate(LANDING_TAB.PROGRAMMES,id); }}>Open programme <ArrowRight className="ml-2 h-4 w-4" /></Button></div>}</DialogContent></Dialog>
  </div>;
}
const samePeriodStart = (start: string) => start==='1900-01-01' ? 'All time' : format(new Date(start),'d MMM yyyy');
