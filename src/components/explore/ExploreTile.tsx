import { Link } from 'react-router-dom';
import { ArrowUpRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useExploreQuery, type ExploreView } from '@/hooks/useExplore';
import { applyDashboardFilters, exploreLink, labelOf, measureLabel, resolveChart, specReady, CHART, type DashboardFilters, type ExploreDataset } from '@/lib/explore';
import { ExploreChart, ExploreTable } from './ExploreChart';

interface Props { view: ExploreView | undefined; datasets: ExploreDataset[]; filters: DashboardFilters; onRemove?: () => void; removing?: boolean }

/** One pinned view. It runs as whoever is looking at it, so each person sees only the data they may see. */
export function ExploreTile({ view, datasets, filters, onRemove, removing }: Props) {
  const ds = datasets.find(d => d.key === view?.params.dataset);
  const applied = view ? applyDashboardFilters(view.params, filters, ds) : null;
  const ready = !!applied && specReady(applied.spec, ds);
  const query = useExploreQuery(applied?.spec ?? null, ready);
  const remove = onRemove && <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label="Remove from dashboard" loading={removing} onClick={onRemove}><X className="h-4 w-4" /></Button>;

  if (!view) return <article className="rounded-lg border bg-card p-4"><div className="flex items-start justify-between gap-2"><div><h3 className="text-sm font-semibold">View not available</h3><p className="mt-1 text-sm text-muted-foreground">This view has not been shared with you, or it was deleted.</p></div>{remove}</div></article>;

  const kind = resolveChart(applied!.spec, ds, query.data);
  const g1 = labelOf(ds, view.params.groups[0]) || undefined;
  const g2 = labelOf(ds, view.params.groups[1]) || undefined;
  const label = measureLabel(ds, view.params.measure);
  return <article className="min-w-0 rounded-lg border bg-card p-4">
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0"><h3 className="truncate text-sm font-semibold text-foreground" title={view.name}>{view.name}</h3>
        <p className="truncate text-xs text-muted-foreground">{ds?.label ?? 'Dataset no longer available'}{view.description ? ` · ${view.description}` : ''}</p></div>
      <div className="flex shrink-0 items-center"><Button variant="ghost" size="icon" className="h-8 w-8" asChild><Link to={exploreLink(applied!.spec, view.id)} aria-label={`Open ${view.name} in Explore`}><ArrowUpRight className="h-4 w-4" /></Link></Button>{remove}</div>
    </div>
    <div className="mt-3">
      {!ds ? <p className="py-6 text-sm text-muted-foreground">The dataset behind this view is no longer in the catalogue.</p>
        : query.isLoading ? <Skeleton className="h-48 w-full" />
        : query.isError ? <div className="py-6 text-sm"><p className="text-destructive">{(query.error as Error).message}</p><Button variant="outline" size="sm" className="mt-2" onClick={() => { void query.refetch(); }}>Retry</Button></div>
        : query.data ? (kind === CHART.table ? <ExploreTable result={query.data} g1Label={g1} g2Label={g2} measureLabel={label} measureType={view.params.measure.type} />
          : <ExploreChart result={query.data} kind={kind} g1Label={g1} g2Label={g2} measureLabel={label} measureType={view.params.measure.type} height={220} />)
        : null}
    </div>
    {applied!.skipped.length > 0 && <p className="mt-2 text-xs text-muted-foreground">The dashboard's {applied!.skipped.join(' and ')} filter does not apply to this dataset.</p>}
  </article>;
}
