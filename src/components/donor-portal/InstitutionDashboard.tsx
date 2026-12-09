import { useState } from 'react';
import { programmeBandClass } from '@/lib/donorPortalDisplay';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { motion, useReducedMotion } from 'framer-motion';
import { supabase } from '@/integrations/supabase/client';
import { useDonorPortal } from '@/hooks/useDonorPortal';
import { useDonorResults } from '@/hooks/useResultsFramework';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AnimatedNumber } from '@/components/motion/AnimatedNumber';
import { StaggerGrid } from '@/components/motion/StaggerGrid';
import { DonorMoneyFlow } from './DonorMoneyFlow';
import { DonorImpactFeed } from './DonorImpactFeed';
import { DUR, EASE_OUT } from '@/lib/motion';
import { ShieldCheck, CalendarClock, MapPin, FileText, Building2, HeartHandshake, ArrowRight, BookOpen } from 'lucide-react';
import {
  heroClauses, moneyParts, programmeChildrenLabel, reachShade, REPORT_PACK_STATUS,
  type DonorOverview, type OverviewProgramme,
} from '@/lib/donorOverview';
import { toast } from 'sonner';

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed border-border bg-donor-inset/60 p-4 text-sm text-donor-secondary">{children}</p>;
}

function SectionTitle({ children, icon }: { children: React.ReactNode; icon?: React.ReactNode }) {
  return <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-donor-heading">{icon}{children}</h2>;
}

export function useDonorOverview(accountId: string | undefined) {
  return useQuery({
    queryKey: ['donor-portal', 'overview', accountId],
    enabled: !!accountId,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc('get_donor_institution_overview', { _account: accountId });
      if (error) { toast.error(`Could not load your overview: ${error.message}`); throw error; }
      return data as DonorOverview;
    },
  });
}

export function InstitutionDashboard({ onNavigate }: { onNavigate: (tab: string, programmeId?: string) => void }) {
  const { donorAccount, impactStories = [], donorDocuments = [] } = useDonorPortal();
  const overview = useDonorOverview(donorAccount?.id);
  const results = useDonorResults();
  const reduced = useReducedMotion();
  const [openProgramme, setOpenProgramme] = useState<OverviewProgramme | null>(null);

  if (overview.isLoading) {
    return <div className="space-y-6"><Skeleton className="h-40 rounded-3xl" /><div className="grid gap-4 md:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-56 rounded-2xl" />)}</div></div>;
  }
  if (overview.error || !overview.data) {
    return <Empty>Your overview could not be loaded. Use Refresh at the top of the page; if it keeps failing, contact the organisation.</Empty>;
  }
  const o = overview.data;
  const clauses = heroClauses(o);
  const maxReach = Math.max(0, ...o.reach.map((r) => r.children), o.reach_other ?? 0);
  const delivered = o.reports.filter((r) => [REPORT_PACK_STATUS.PUBLISHED, REPORT_PACK_STATUS.SENT, REPORT_PACK_STATUS.DELIVERED].includes((r.status || '').toLowerCase() as any));
  const due = o.reports.filter((r) => !delivered.includes(r));
  const b = o.badges || {};
  const badges = [
    b.registration && 'Registered organisation',
    b.ngo_board && 'NGO Board certificate on file',
    b.pbo && 'Public Benefit Organisation',
    b.tax_exemption && 'Tax exemption certificate on file',
  ].filter(Boolean) as string[];
  const programmeStories = openProgramme ? impactStories.filter((s: any) => s.program_id === openProgramme.id) : [];

  return (
    <div className="space-y-12">
      {/* Hero */}
      <motion.section
        initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: DUR.entrance, ease: EASE_OUT }}
        className="border-l-4 border-primary py-2 pl-5 sm:pl-8"
      >
        <div className="mb-3 flex items-center gap-2 text-sm font-medium text-primary">
          <HeartHandshake className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>So glad you're here</span>
        </div>
        <h1 className="break-words font-display text-3xl font-bold leading-tight text-donor-heading sm:text-4xl">
          {donorAccount?.name?.trim() ? `Welcome back, ${donorAccount.name.trim()}.` : 'Welcome back.'}
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-donor-secondary">
          Thank you for being part of our community and standing alongside the children and families we serve. We're glad to share this journey with you.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="outline" className="gap-2 border-border bg-card text-donor-heading" onClick={() => onNavigate('impact')}>
            <BookOpen className="h-4 w-4" aria-hidden="true" /> Read their stories
          </Button>
          <Button variant="ghost" className="gap-2 text-donor-link" onClick={() => onNavigate('reports')}>
            Your latest reports <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
        <div className="mt-6 border-t border-border pt-5">
        <p className="text-xs font-semibold text-donor-link">TOGETHER IN {o.year}</p>
        {clauses.length ? (
          <h2 className="mt-2 font-display text-xl font-semibold leading-snug text-donor-heading sm:text-2xl">
            {clauses.map((c, i) => (
              <span key={c.key}>
                {i > 0 && <span className="text-donor-secondary"> · </span>}
                <button type="button" onClick={() => onNavigate(c.tab)} className="rounded underline decoration-donor-link/40 decoration-2 underline-offset-8 hover:decoration-donor-link focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {c.text}
                </button>
              </span>
            ))}
          </h2>
        ) : (
          <h2 className="mt-2 font-display text-xl font-semibold text-donor-heading">Your partnership with the organisation</h2>
        )}
        <p className="mt-3 max-w-2xl text-xs leading-relaxed text-donor-secondary">
          From the organisation's live records · Updated as visits and school attendance are recorded.
        </p>
        </div>
      </motion.section>

      {/* Programme cards */}
      <section className="space-y-4">
        <SectionTitle icon={<Building2 className="h-5 w-5 text-donor-link" />}>Programmes you fund</SectionTitle>
        {o.programmes.length ? (
          <StaggerGrid className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {o.programmes.map((p) => {
              const received = moneyParts(p.received);
              const allocated = moneyParts(p.allocated);
              return (
                <button key={p.id} type="button" onClick={() => setOpenProgramme(p)}
                  className="group h-full w-full overflow-hidden rounded-2xl border border-border bg-card text-left transition-transform duration-150 hover:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <div aria-hidden="true" className={`h-1.5 w-full ${programmeBandClass(p.id)}`} />
                  <div className="space-y-3 p-5">
                    <h3 className="font-display text-lg font-semibold text-donor-heading">{p.name}</h3>
                    <p className="text-3xl font-bold text-donor-heading">
                      {p.children >= o.minimum_cell ? <AnimatedNumber value={p.children} /> : '—'}
                      <span className="ml-2 text-sm font-normal text-donor-secondary">{p.children >= o.minimum_cell ? 'children reached' : programmeChildrenLabel(p.children, o.minimum_cell)}</span>
                    </p>
                    <p className="text-xs text-donor-secondary">Key indicator: approved results are published after each reporting period is signed off.</p>
                    {o.money_visible && (
                      <dl className="grid grid-cols-2 gap-2 text-xs">
                        <div><dt className="text-muted-foreground">Received</dt><dd className="font-semibold text-donor-heading">{received ?? 'Not yet recorded'}</dd></div>
                        <div><dt className="text-muted-foreground">Allocated</dt><dd className="font-semibold text-donor-heading">{allocated ?? 'Not yet allocated'}</dd></div>
                      </dl>
                    )}
                    <p className="text-xs text-muted-foreground">{p.last_update ? `Last update ${format(new Date(p.last_update), 'd MMM yyyy')}` : 'No approved update yet'}</p>
                  </div>
                </button>
              );
            })}
          </StaggerGrid>
        ) : <Empty>Programme cards appear once the children you support are enrolled in a programme by the organisation.</Empty>}
      </section>

      {/* Coming up */}
      <section className="space-y-4">
        <SectionTitle icon={<CalendarClock className="h-5 w-5 text-donor-warm" />}>Coming up</SectionTitle>
        {due.length ? (
          <ul className="space-y-2">{due.map((r) => (
            <li key={r.id} className="flex items-center justify-between rounded-xl border border-donor-warm/40 bg-card p-4 text-sm">
              <span className="font-medium text-donor-heading">{r.title}</span>
              <span className="text-donor-secondary">{r.period_end ? `Period ending ${format(new Date(r.period_end), 'd MMM yyyy')}` : 'Date to be confirmed'}</span>
            </li>))}</ul>
        ) : <Empty>Reports due, scheduled visits and programme events will be listed here. Quarterly reports are published in the first weeks after each quarter closes.</Empty>}
      </section>

      {/* Money */}
      {o.money_visible && (
        <section className="space-y-4">
          <SectionTitle>Where your money went</SectionTitle>
          <div className="rounded-2xl border border-border bg-card p-5"><DonorMoneyFlow /></div>
        </section>
      )}

      {/* Reach */}
      <section className="space-y-4">
        <SectionTitle icon={<MapPin className="h-5 w-5 text-donor-link" />}>Where the children live</SectionTitle>
        <p className="text-xs text-donor-secondary">By county, aggregate only. Areas with fewer than {o.minimum_cell} children are grouped so no child can be identified.</p>
        {o.reach.length || o.reach_other ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {o.reach.map((r) => (
              <li key={r.area} className="rounded-2xl border border-border p-4" style={{ backgroundColor: `hsl(var(--primary) / ${reachShade(r.children, maxReach) * 0.45})` }}>
                <p className="text-xs uppercase tracking-wider text-donor-secondary">{r.area}</p>
                <p className="mt-1 text-2xl font-bold text-donor-heading">{r.children.toLocaleString()}</p>
              </li>
            ))}
            {o.reach_other ? (
              <li className="rounded-2xl border border-border p-4" style={{ backgroundColor: `hsl(var(--primary) / ${reachShade(o.reach_other, maxReach) * 0.45})` }}>
                <p className="text-xs uppercase tracking-wider text-donor-secondary">Other or unrecorded areas</p>
                <p className="mt-1 text-2xl font-bold text-donor-heading">{o.reach_other.toLocaleString()}</p>
              </li>
            ) : null}
          </ul>
        ) : <Empty>The reach map fills in once the organisation records the county for the children you support.</Empty>}
        {o.reach_hidden && <p className="text-xs text-muted-foreground">Some children live in areas too small to show safely.</p>}
      </section>

      {/* Field evidence */}
      <section className="space-y-4">
        <SectionTitle>From the field</SectionTitle>
        <div className="rounded-2xl border border-border bg-card p-5"><DonorImpactFeed /></div>
      </section>

      {/* Reports & compliance */}
      <section className="space-y-4">
        <SectionTitle icon={<FileText className="h-5 w-5 text-donor-link" />}>Reports and compliance</SectionTitle>
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="rounded-2xl"><CardContent className="space-y-3 p-5">
            <h3 className="font-semibold text-donor-heading">Delivered reports</h3>
            {delivered.length || donorDocuments.length ? (
              <ul className="space-y-1 text-sm">
                {delivered.map((r) => <li key={r.id} className="text-donor-heading">{r.title}</li>)}
                {donorDocuments.slice(0, 5).map((d: any) => <li key={d.id} className="text-donor-heading">{d.title}</li>)}
                <li><button type="button" className="text-donor-link underline-offset-4 hover:underline" onClick={() => onNavigate('documents')}>Open all documents</button></li>
              </ul>
            ) : <Empty>Quarterly reports are published in the first weeks after each quarter closes and will be downloadable here.</Empty>}
          </CardContent></Card>
          <Card className="rounded-2xl"><CardContent className="space-y-3 p-5">
            <h3 className="font-semibold text-donor-heading">Trust and registration</h3>
            {badges.length ? (
              <ul className="flex flex-wrap gap-2">{badges.map((t) => <li key={t}><Badge variant="secondary" className="gap-1"><ShieldCheck className="h-3 w-3" />{t}</Badge></li>)}</ul>
            ) : <Empty>Registration and tax-exemption badges appear once the organisation uploads its certificates.</Empty>}
          </CardContent></Card>
        </div>
      </section>

      <Dialog open={!!openProgramme} onOpenChange={(v) => !v && setOpenProgramme(null)}>
        <DialogContent className="donor-theme max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
          {openProgramme && <>
            <DialogHeader>
              <DialogTitle className="font-display text-2xl text-donor-heading">{openProgramme.name}</DialogTitle>
              <DialogDescription>{openProgramme.description || programmeChildrenLabel(openProgramme.children, o.minimum_cell)}</DialogDescription>
            </DialogHeader>
            <div className="space-y-6">
              <section className="space-y-2">
                <h3 className="font-semibold text-donor-heading">Results</h3>
                {results.isLoading ? <Skeleton className="h-16" /> : results.data?.length ? (
                  <ul className="space-y-2">{results.data.map((r) => (
                    <li key={r.id} className="rounded-xl bg-donor-inset p-3 text-sm"><p className="font-medium text-donor-heading">{r.snapshot.name}</p><p className="text-donor-secondary">{r.snapshot.current ?? 'Unavailable'} {r.snapshot.unit} · {r.period_start} – {r.period_end}</p></li>
                  ))}</ul>
                ) : <Empty>Indicator results appear here after each reporting period is approved by the organisation.</Empty>}
              </section>
              <section className="space-y-2">
                <h3 className="font-semibold text-donor-heading">Stories</h3>
                {programmeStories.length ? programmeStories.map((s: any) => (
                  <article key={s.id} className="rounded-xl bg-donor-inset p-3"><p className="font-medium text-donor-heading">{s.title}</p><p className="line-clamp-3 text-sm text-donor-secondary">{s.story_text}</p></article>
                )) : <Empty>Approved stories from this programme will appear here once staff share them with you.</Empty>}
              </section>
              <button type="button" className="text-sm text-donor-link hover:underline" onClick={() => { const id = openProgramme.id; setOpenProgramme(null); onNavigate('beneficiaries', id); }}>
                See the children in this programme
              </button>
            </div>
          </>}
        </DialogContent>
      </Dialog>
    </div>
  );
}
