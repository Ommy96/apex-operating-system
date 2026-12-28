import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useDashboardTiles, useExploreCatalogue, useExploreDashboards, useExploreViews } from '@/hooks/useExplore';
import { PLACEMENT, type Placement } from '@/lib/explore';
import { ExploreTile } from './ExploreTile';

/** Views pinned from Explore to the admin dashboard or to one programme's dashboard. Renders nothing until something is pinned. */
export function PinnedViews({ placement, programId }: { placement: Exclude<Placement, 'custom'>; programId?: string }) {
  const { dashboards, unpin, isError: boardError, error: boardErr, refetch: retryBoards } = useExploreDashboards();
  const board = dashboards.find(d => d.placement === placement && (placement === PLACEMENT.admin || d.program_id === programId));
  const tiles = useDashboardTiles(board?.id);
  const { views, isError: viewError, error: viewErr, refetch: retryViews } = useExploreViews();
  const catalogue = useExploreCatalogue();
  if (boardError || tiles.isError || catalogue.isError || viewError) return <section className="mb-8 rounded-lg border p-4"><p className="text-sm text-destructive">Pinned views could not be loaded: {(boardErr ?? tiles.error ?? catalogue.error ?? viewErr)?.message}</p><Button className="mt-2" variant="outline" size="sm" onClick={() => { void retryBoards(); void retryViews(); void tiles.refetch(); void catalogue.refetch(); }}>Retry pinned views</Button></section>;
  if (!board || (!tiles.isLoading && !tiles.data?.length)) return null;
  const filters = { ...board.filters, ...(placement === PLACEMENT.program && programId ? { program_id: programId } : {}) };
  return <section className="mb-8" aria-labelledby={`pinned-${placement}`}>
    <div className="mb-3 flex items-center justify-between gap-3"><h2 id={`pinned-${placement}`} className="text-base font-semibold">Pinned views</h2><Button variant="ghost" size="sm" asChild><Link to={`/dashboards/${board.id}`}>Manage</Link></Button></div>
    {tiles.isLoading || catalogue.isLoading ? <div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-64 w-full" /><Skeleton className="h-64 w-full" /></div>
      : <div className="grid min-w-0 gap-4 lg:grid-cols-2">{tiles.data!.map(t => <ExploreTile key={t.id} view={views.find(v => v.id === t.view_id)} datasets={catalogue.data ?? []} filters={filters}
          onRemove={() => unpin.mutate(t.id, { onError: e => toast.error((e as Error).message) })} removing={unpin.isPending && unpin.variables === t.id} />)}</div>}
  </section>;
}
