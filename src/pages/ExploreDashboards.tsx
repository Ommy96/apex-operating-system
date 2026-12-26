import { useState } from 'react';
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { LayoutGrid, Plus, ArrowUpRight, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeroHeader } from '@/components/PageHeroHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog';
import { useDashboardTiles, useExploreCatalogue, useExploreDashboards, useExplorePrograms, useExploreViews } from '@/hooks/useExplore';
import { PLACEMENT, SHARE, SHARE_LABELS, type DashboardFilters, type ShareLevel } from '@/lib/explore';
import { ExploreTile } from '@/components/explore/ExploreTile';
import { ExploreSelect } from '@/components/explore/ExploreControls';

export default function ExploreDashboards() {
  const { dashboardId } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const boards = useExploreDashboards();
  const views = useExploreViews();
  const catalogue = useExploreCatalogue();
  const programs = useExplorePrograms();
  const board = boards.dashboards.find(d => d.id === dashboardId);
  const tiles = useDashboardTiles(board?.id);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [share, setShare] = useState<ShareLevel>(SHARE.me);
  const [pinId, setPinId] = useState('');
  const filters: DashboardFilters = {
    date_from: params.get('from') ?? board?.filters.date_from,
    date_to: params.get('to') ?? board?.filters.date_to,
    program_id: board?.placement === PLACEMENT.program ? board.program_id : params.get('programme') ?? board?.filters.program_id,
    county: params.get('county') ?? board?.filters.county,
  };
  const set = (key: string, value: string) => setParams(p => { const n = new URLSearchParams(p); n.set(key, value); return n; }, { replace: true });
  const mayEdit = board && (board.user_id === boards.userId || board.placement !== PLACEMENT.custom);

  return <main className="min-w-0 p-4 pb-24 md:p-8"><PageHeroHeader title={board?.name ?? 'Dashboards'} icon={LayoutGrid} description={board?.description ?? 'Keep your saved views together. Every tile uses the viewer’s own access.'} actions={<><Button asChild variant="outline"><Link to="/explore">Explore</Link></Button>{board && <Button asChild variant="outline"><Link to="/dashboards">All dashboards</Link></Button>}<Button onClick={() => { setName(''); setDescription(''); setShare(SHARE.me); setCreateOpen(true); }}><Plus className="h-4 w-4" />New dashboard</Button></>} />
    {boards.isLoading ? <Skeleton className="h-64 w-full" /> : boards.isError ? <div role="alert"><p className="text-destructive">{boards.error?.message}</p><Button variant="outline" onClick={() => { void boards.refetch(); }}>Retry dashboards</Button></div>
      : !dashboardId ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{boards.dashboards.map(d => <Link key={d.id} to={`/dashboards/${d.id}`} className="rounded-xl border bg-card p-5 transition-colors hover:border-primary/60"><div className="flex justify-between gap-3"><LayoutGrid className="h-5 w-5 text-primary" /><ArrowUpRight className="h-4 w-4 text-muted-foreground" /></div><h2 className="mt-4 text-base font-semibold">{d.name}</h2>{d.description && <p className="mt-1 text-sm text-muted-foreground">{d.description}</p>}<p className="mt-4 text-xs text-muted-foreground">{d.placement === PLACEMENT.custom ? SHARE_LABELS[d.shared_with] : d.placement === PLACEMENT.admin ? 'Admin dashboard' : 'Programme dashboard'}</p></Link>)}{!boards.dashboards.length && <div className="col-span-full rounded-xl border border-dashed px-5 py-12 text-center"><LayoutGrid className="mx-auto h-7 w-7 text-muted-foreground" /><h2 className="mt-3 font-semibold">Your first dashboard starts with a question</h2><p className="mt-2 text-sm text-muted-foreground">Save a view in Explore, then pin it to a new dashboard.</p><Button asChild className="mt-4" variant="outline"><Link to="/explore">Ask a question</Link></Button></div>}</div>
      : !board ? <div className="rounded-lg border p-6"><h2 className="font-semibold">Dashboard not available</h2><p className="mt-2 text-sm text-muted-foreground">It may have been removed or not shared with you.</p></div>
      : <>
        <section className="mb-6 rounded-xl border bg-card p-4" aria-label="Dashboard filters"><div className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5"><label htmlFor="dashboard-from" className="text-xs font-medium text-muted-foreground">From</label><Input id="dashboard-from" type="date" value={filters.date_from ?? ''} onChange={e => set('from', e.target.value)} /></div>
          <div className="space-y-1.5"><label htmlFor="dashboard-to" className="text-xs font-medium text-muted-foreground">To</label><Input id="dashboard-to" type="date" value={filters.date_to ?? ''} onChange={e => set('to', e.target.value)} /></div>
          <ExploreSelect label="Programme" value={filters.program_id} disabled={board.placement === PLACEMENT.program} emptyLabel="All programmes" onChange={v => set('programme', v)} options={(programs.data ?? []).map(p => ({ key: p.id, label: p.name, group: '' }))} />
          <div className="space-y-1.5"><label htmlFor="dashboard-county" className="text-xs font-medium text-muted-foreground">County</label><Input id="dashboard-county" value={filters.county ?? ''} placeholder="All counties" onChange={e => set('county', e.target.value)} /></div>
        </div><div className="mt-3 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-muted-foreground">These filters apply to every tile that supports them.</p>{mayEdit && <Button size="sm" variant="outline" loading={boards.update.isPending} onClick={() => boards.update.mutate({ id: board.id, patch: { filters } }, { onSuccess: () => toast.success('Dashboard filters saved'), onError: e => toast.error((e as Error).message) })}>Save default filters</Button>}</div></section>
        {mayEdit && <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div className="flex flex-wrap items-end gap-2"><div className="w-72 max-w-full"><ExploreSelect label="Add a saved view" value={pinId} emptyLabel="Choose view…" onChange={setPinId} options={views.views.map(v => ({ key: v.id, label: v.name, group: '' }))} /></div><Button disabled={!pinId} loading={boards.pin.isPending} onClick={() => boards.pin.mutate({ dashboardId: board.id, viewId: pinId }, { onSuccess: () => { toast.success('View pinned'); setPinId(''); }, onError: e => toast.error((e as Error).message) })}><Plus className="h-4 w-4" />Add tile</Button></div>
          {board.placement === PLACEMENT.custom && board.user_id === boards.userId && <div className="flex items-end gap-2"><div className="w-48"><ExploreSelect label="Dashboard shared with" value={board.shared_with} onChange={v => boards.update.mutate({ id: board.id, patch: { shared_with: v as ShareLevel } }, { onSuccess: () => toast.success('Sharing updated'), onError: e => toast.error((e as Error).message) })} options={Object.values(SHARE).map(s => ({ key: s, label: SHARE_LABELS[s], group: '' }))} /></div><Button variant="ghost" size="icon" aria-label="Delete dashboard" onClick={() => setDeleteOpen(true)}><Trash2 className="h-4 w-4" /></Button></div>}
        </div>}
        {tiles.isLoading || catalogue.isLoading || views.isLoading ? <div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-64" /><Skeleton className="h-64" /></div> : tiles.isError || catalogue.isError || views.isError ? <div role="alert" className="p-5"><p className="text-destructive">{((tiles.error ?? catalogue.error ?? views.error) as Error)?.message}</p><Button variant="outline" onClick={() => { void tiles.refetch(); void catalogue.refetch(); void views.refetch(); }}>Retry tiles</Button></div>
          : !tiles.data?.length ? <p className="rounded-lg border border-dashed py-12 text-center text-sm text-muted-foreground">No views pinned yet. Add a saved view above, or open Explore to create one.</p>
          : <div className="grid min-w-0 gap-4 lg:grid-cols-2">{tiles.data.map(t => <ExploreTile key={t.id} view={views.views.find(v => v.id === t.view_id)} datasets={catalogue.data ?? []} filters={filters} onRemove={mayEdit ? () => boards.unpin.mutate(t.id, { onSuccess: () => toast.success('Tile removed'), onError: e => toast.error((e as Error).message) }) : undefined} removing={boards.unpin.isPending && boards.unpin.variables === t.id} />)}</div>}
      </>}
    <Dialog open={createOpen} onOpenChange={setCreateOpen}><DialogContent><DialogHeader><DialogTitle>Create a dashboard</DialogTitle></DialogHeader><div className="space-y-4"><div className="space-y-1.5"><label htmlFor="dashboard-name">Name</label><Input id="dashboard-name" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Programme outcomes" maxLength={120} /></div><div className="space-y-1.5"><label htmlFor="dashboard-description">Description</label><Textarea id="dashboard-description" value={description} onChange={e => setDescription(e.target.value)} maxLength={600} /></div><ExploreSelect label="Shared with" value={share} onChange={v => setShare(v as ShareLevel)} options={Object.values(SHARE).map(s => ({ key: s, label: SHARE_LABELS[s], group: '' }))} /></div><DialogFooter><Button variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button><Button disabled={!name.trim()} loading={boards.create.isPending} onClick={() => boards.create.mutate({ name, description, shared_with: share }, { onSuccess: id => { toast.success('Dashboard created'); setCreateOpen(false); navigate(`/dashboards/${id}`); }, onError: e => toast.error((e as Error).message) })}>Create dashboard</Button></DialogFooter></DialogContent></Dialog>
    <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete this dashboard?</AlertDialogTitle><AlertDialogDescription>Its tiles will be removed. The saved views and original data stay untouched.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => boards.remove.mutate(board!.id, { onSuccess: () => { toast.success('Dashboard deleted'); navigate('/dashboards'); }, onError: e => toast.error((e as Error).message) })}>Delete dashboard</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </main>;
}
