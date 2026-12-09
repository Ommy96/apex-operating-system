import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useDonorLanding } from '@/hooks/useDonorLanding';
import { LANDING_PERIOD, programmeOrder, type LandingPeriod } from '@/lib/donorLanding';
import { programmeChildrenLabel } from '@/lib/donorOverview';
import { inPeriod } from '@/lib/donorPeriodReport';
import { programmeBandClass } from '@/lib/donorPortalDisplay';
import { ProgrammeMoneyBar } from './InstitutionDashboard';
import { StaggerGrid } from '@/components/motion/StaggerGrid';
import { ArrowLeft, ArrowRight } from 'lucide-react';
interface Props { onSelectProgramme?: (programmeId: string) => void; selectedProgramme?: string | null; onBack?: () => void; period?: LandingPeriod; onOpenChildren?: (id: string) => void }
export function DonorProgrammesTab({ onSelectProgramme, selectedProgramme, onBack, period=LANDING_PERIOD.YEAR, onOpenChildren }: Props) {
  const l = useDonorLanding(period);
  if (l.overview.isLoading) return <Skeleton className="h-48" />;
  if (l.overview.error) return <p role="alert" className="text-sm text-destructive">Could not load programmes.</p>;
  const o=l.overview.data;
  if (!o?.programmes.length) return <p className="text-sm text-donor-secondary">No programmes recorded for your sponsorships.</p>;
  const ordered=programmeOrder(o.programmes,l.report.data,l.currency,l.dates);
  const programmes = selectedProgramme ? ordered.filter(p => p.id===selectedProgramme) : ordered;
  return <section className="space-y-5">
    {selectedProgramme && <Button variant="ghost" onClick={onBack}><ArrowLeft className="mr-2 h-4 w-4" />All programmes</Button>}
    <StaggerGrid className={selectedProgramme ? 'grid gap-4' : 'grid gap-4 sm:grid-cols-2'}>{programmes.map(p => <article key={p.id} className="overflow-hidden rounded-lg border border-border bg-card"><div className={`h-1 ${programmeBandClass(p.id)}`} /><div className="space-y-4 p-5"><h2 className="text-xl font-semibold text-donor-heading">{p.name}</h2>{p.description && <p className="text-sm leading-relaxed text-donor-secondary">{p.description}</p>}<p className="text-sm text-donor-secondary">{programmeChildrenLabel(p.children,o.minimum_cell)}</p>
      {l.access?.money_summary && <ProgrammeMoneyBar report={l.report.data} id={p.id} currency={l.currency} period={l.dates} />}
      {selectedProgramme ? <>{(l.impactStories || []).filter((s: any) => s.program_id===p.id && inPeriod(s.published_at,l.dates.start,l.dates.end)).map((s: any) => <div key={s.id} className="space-y-2 border-t border-border pt-4"><h3 className="font-semibold text-donor-heading">{s.title}</h3><p className="text-sm leading-relaxed text-donor-secondary">{s.story_text}</p></div>)}{l.access?.children && onOpenChildren && <Button variant="outline" onClick={() => onOpenChildren(p.id)}>View sponsored children <ArrowRight className="ml-2 h-4 w-4" /></Button>}</> : <Button variant="outline" onClick={() => onSelectProgramme?.(p.id)}>Open programme <ArrowRight className="ml-2 h-4 w-4" /></Button>}
    </div></article>)}</StaggerGrid>
  </section>;
}
