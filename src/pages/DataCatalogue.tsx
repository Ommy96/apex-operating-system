import { Link, useSearchParams } from 'react-router-dom';
import { Database, ArrowUpRight, Search } from 'lucide-react';
import { PageHeroHeader } from '@/components/PageHeroHeader';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useExploreCatalogue, useExploreProfile } from '@/hooks/useExplore';
import { FIELD_TYPE_LABELS, SOURCE_LABELS, SUPPRESSED_LABEL, completenessPct, defaultSpec, exploreLink, type ExploreDataset } from '@/lib/explore';

function DatasetDetail({ ds }: { ds: ExploreDataset }) {
  const profile = useExploreProfile(ds.key, true);
  return <section className="min-w-0 rounded-xl border bg-card p-5" aria-label="Dataset details">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><Badge variant="secondary">{SOURCE_LABELS[ds.source] ?? 'Records'}</Badge><h2 className="mt-2 text-xl font-semibold">{ds.label}</h2><p className="mt-1 text-sm text-muted-foreground">{ds.description}</p></div><Button asChild><Link to={exploreLink(defaultSpec(ds.key))}>Explore dataset<ArrowUpRight className="h-4 w-4" /></Link></Button></div>
    <dl className="my-5 grid gap-4 sm:grid-cols-3 text-sm"><div><dt className="text-xs text-muted-foreground">Unit of analysis</dt><dd className="mt-1">{ds.grain}</dd></div><div><dt className="text-xs text-muted-foreground">Visible rows</dt><dd className="mt-1 tabular-nums">{ds.row_count == null ? SUPPRESSED_LABEL : ds.row_count.toLocaleString()}</dd></div><div><dt className="text-xs text-muted-foreground">Latest recorded date</dt><dd className="mt-1">{ds.last_updated ? new Date(ds.last_updated).toLocaleDateString('en-KE') : 'No date available'}</dd></div></dl>
    <h3 className="mb-3 text-sm font-semibold">Fields and completeness</h3>
    {profile.isError && <p className="mb-3 text-sm text-destructive">{(profile.error as Error).message} <button className="underline" onClick={() => { void profile.refetch(); }}>Retry</button></p>}
    <div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead>Field</TableHead><TableHead>Type</TableHead><TableHead className="text-right">Filled in</TableHead></TableRow></TableHeader><TableBody>{ds.fields.map(f => {
      const n = profile.data?.filled[f.key]; const pct = completenessPct(n, profile.data?.rows);
      return <TableRow key={f.key}><TableCell className="font-medium">{f.label}{f.custom && <Badge variant="outline" className="ml-2 text-[10px]">Custom</Badge>}</TableCell><TableCell className="text-muted-foreground">{FIELD_TYPE_LABELS[f.type] ?? f.type}</TableCell><TableCell className="text-right tabular-nums">{profile.isLoading ? <Skeleton className="ml-auto h-4 w-16" /> : n == null && profile.data ? 'Protected' : pct == null ? '—' : `${pct}%`}</TableCell></TableRow>;
    })}</TableBody></Table></div>
    {!ds.fields.length && <p className="py-4 text-sm text-muted-foreground">No questions yet. Questions you add to this form will appear here automatically.</p>}
    {!!ds.dimensions.length && <><h3 className="mb-2 mt-5 text-sm font-semibold">Linked breakdowns</h3><div className="flex flex-wrap gap-2">{ds.dimensions.map(d => <Badge key={d.key} variant="outline">{d.label}</Badge>)}</div></>}
    <p className="mt-5 text-xs text-muted-foreground">Only data visible to you is counted. Personal data groups with fewer than 5 people are protected. Free text can be filtered or counted, never grouped.</p>
  </section>;
}

export default function DataCatalogue() {
  const [params, setParams] = useSearchParams();
  const query = useExploreCatalogue();
  const search = params.get('search') ?? '';
  const chosen = params.get('dataset');
  const datasets = query.data ?? [];
  const visible = datasets.filter(d => `${d.label} ${d.description} ${d.fields.map(f => f.label).join(' ')}`.toLowerCase().includes(search.toLowerCase()));
  const ds = datasets.find(d => d.key === chosen);
  const update = (key: string, value: string) => setParams(p => { const next = new URLSearchParams(p); value ? next.set(key, value) : next.delete(key); return next; });
  return <main className="min-w-0 p-4 pb-24 md:p-8"><PageHeroHeader title="Data catalogue" icon={Database} description="Find the data your organisation collects, its fields and how complete it is." actions={<Button asChild variant="outline"><Link to="/explore">Open Explore</Link></Button>} />
    <div className="relative mb-6 max-w-lg"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input className="pl-9" aria-label="Search datasets" placeholder="Search datasets or fields…" value={search} onChange={e => update('search', e.target.value)} /></div>
    {query.isLoading ? <div className="grid gap-4 md:grid-cols-3">{[1,2,3,4,5,6].map(i => <Skeleton key={i} className="h-36" />)}</div>
      : query.isError ? <div role="alert" className="rounded-lg border p-5"><p className="text-destructive">{(query.error as Error).message}</p><Button variant="outline" className="mt-3" onClick={() => { void query.refetch(); }}>Retry catalogue</Button></div>
      : <div className={ds ? 'grid min-w-0 gap-6 lg:grid-cols-[minmax(220px,1fr)_minmax(0,2fr)]' : ''}>
        <div className={ds ? 'space-y-2' : 'grid gap-3 sm:grid-cols-2 xl:grid-cols-3'}>{visible.map(d => <button type="button" key={d.key} onClick={() => update('dataset', d.key)} className={`w-full rounded-lg border p-4 text-left transition-colors hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${d.key === chosen ? 'border-primary bg-primary/5' : 'bg-card'}`}>
          <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-semibold">{d.label}</h2><ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" /></div>
          <p className="mt-1 text-xs text-muted-foreground">{d.grain}</p><p className="mt-3 text-xs text-muted-foreground tabular-nums">{d.row_count == null ? SUPPRESSED_LABEL : d.row_count.toLocaleString()} visible rows · {d.fields.length} fields · {SOURCE_LABELS[d.source] ?? 'Records'}</p>
        </button>)}{!visible.length && <p className="py-8 text-sm text-muted-foreground">No datasets match your search.</p>}</div>
        {ds && <DatasetDetail key={ds.key} ds={ds} />}
      </div>}
  </main>;
}
