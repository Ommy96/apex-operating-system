import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Compass, Plus, X, Save, Pin, Download, RotateCcw, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeroHeader } from '@/components/PageHeroHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { useExploreCatalogue, useExplorePrograms, useExploreQuery, useExploreViews } from '@/hooks/useExplore';
import { usePermissions } from '@/hooks/usePermissions';
import {
  CHART, CHART_LABELS, MEASURE, OP_LABELS, defaultSpec, decodeSpec, encodeSpec, fieldTypeOf, filterOptions, groupOptions,
  labelOf, measureLabel, measureOptions, normaliseSpec, opNeedsValue, opsFor, resolveChart, specReady, toExportRows, exploreCsv,
  type ChartKind, type ExploreSpec,
} from '@/lib/explore';
import { exportToXlsx } from '@/lib/analyticsExport';
import { downloadBlob } from '@/lib/fileDelivery';
import { ExploreSelect, ExploreValue } from '@/components/explore/ExploreControls';
import { ExploreChart, ExploreTable } from '@/components/explore/ExploreChart';
import { SaveExploreView } from '@/components/explore/SaveExploreView';
import { PinExploreView } from '@/components/explore/PinExploreView';

export default function Explore() {
  const [params, setParams] = useSearchParams();
  const catalogue = useExploreCatalogue();
  const programs = useExplorePrograms();
  const views = useExploreViews();
  const { can } = usePermissions();
  const [saveOpen, setSaveOpen] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);
  const spec = decodeSpec(params.get('q')) ?? defaultSpec(params.get('dataset') ?? 'beneficiaries');
  const ds = catalogue.data?.find(d => d.key === spec.dataset);
  const ready = specReady(spec, ds);
  const query = useExploreQuery(spec, ready);
  const viewId = params.get('view') ?? undefined;
  const setSpec = (next: ExploreSpec, keepView = true) => setParams(p => { const v = new URLSearchParams(p); v.set('q', encodeSpec(next)); v.delete('dataset'); if (!keepView) v.delete('view'); return v; }, { replace: true });
  const update = (patch: Partial<ExploreSpec>) => setSpec({ ...spec, ...patch });
  const updateFilter = (index: number, patch: Partial<ExploreSpec['filters'][number]>) => update({ filters: spec.filters.map((f, i) => i === index ? { ...f, ...patch } : f) });
  const measureOpts = measureOptions(ds);
  const chosenMeasure = measureOpts.find(o => o.type === spec.measure.type);
  const measureFields = ds?.fields.filter(f => chosenMeasure?.needs?.includes(f.type)) ?? [];
  const groups = groupOptions(ds);
  const kind = resolveChart(spec, ds, query.data);
  const g1 = labelOf(ds, spec.groups[0]) || undefined;
  const g2 = labelOf(ds, spec.groups[1]) || undefined;
  const mLabel = measureLabel(ds, spec.measure);

  useEffect(() => { if (query.isError) toast.error((query.error as Error).message); }, [query.isError, query.error]);
  useEffect(() => { if (catalogue.isError) toast.error((catalogue.error as Error).message); }, [catalogue.isError, catalogue.error]);

  const download = (format: 'csv' | 'xlsx') => {
    if (!query.data) return;
    const rows = toExportRows(query.data, { g1, g2, measure: mLabel }, spec.measure.type);
    const metadata = [
      { Detail: 'Dataset', Value: ds?.label ?? spec.dataset }, { Detail: 'Unit', Value: ds?.grain ?? '' },
      { Detail: 'Period from', Value: spec.date_from ?? 'All dates' }, { Detail: 'Period to', Value: spec.date_to ?? 'All dates' },
      { Detail: 'Measure', Value: mLabel }, { Detail: 'Privacy', Value: 'Cells below 5 distinct people show <5; hidden totals cannot be inferred.' },
      { Detail: 'Generated', Value: query.data.generated_at },
    ];
    if (format === 'csv') downloadBlob(new Blob([exploreCsv(rows)], { type: 'text/csv;charset=utf-8' }), `explore-${spec.dataset.replace(/[^a-z0-9_-]/gi, '-')}.csv`);
    else exportToXlsx({ Results: rows, Context: metadata }, `explore-${ds?.label ?? 'data'}`);
    toast.success(`${format.toUpperCase()} download started`);
  };

  return <main className="min-w-0 p-4 pb-24 md:p-8"><PageHeroHeader title="Explore" icon={Compass} description="Ask a question about the data you collect. No formulas or code needed." actions={<><Button asChild variant="outline"><Link to="/data-catalogue">Data catalogue</Link></Button><Button asChild variant="outline"><Link to="/dashboards">Dashboards</Link></Button></>} />
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="w-full sm:max-w-sm"><ExploreSelect label="Saved views" value={viewId} emptyLabel="Open a saved view…" onChange={id => { const v = views.views.find(x => x.id === id); if (v) setParams(p => { const n = new URLSearchParams(p); n.set('q', encodeSpec(v.params)); n.set('view', id); return n; }); }} options={views.views.map(v => ({ key: v.id, label: v.name, group: v.user_id === views.userId ? 'My views' : 'Shared with me' }))} /></div>
      <div className="flex flex-wrap gap-2"><Button variant="ghost" onClick={() => setSpec(defaultSpec(spec.dataset), false)}><RotateCcw className="h-4 w-4" />Reset</Button><Button variant="outline" onClick={() => setSaveOpen(true)} disabled={!ready}><Save className="h-4 w-4" />Save view</Button><Button variant="outline" onClick={() => setPinOpen(true)} disabled={!viewId}><Pin className="h-4 w-4" />Pin to dashboard</Button></div>
    </div>
    {catalogue.isLoading ? <Skeleton className="h-60 w-full" /> : catalogue.isError ? <div role="alert" className="rounded-lg border p-5"><p className="text-destructive">{(catalogue.error as Error).message}</p><Button variant="outline" className="mt-3" onClick={() => { void catalogue.refetch(); }}>Retry catalogue</Button></div> : <>
      <section className="rounded-xl border bg-card p-4 md:p-5" aria-label="Build a question">
        <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-4">
          <ExploreSelect label="Dataset" value={spec.dataset} onChange={key => { const next = catalogue.data?.find(d => d.key === key); if (next) setSpec(normaliseSpec(defaultSpec(key), next), false); }} options={(catalogue.data ?? []).map(d => ({ key: d.key, label: d.label, group: d.source === 'form' ? 'M&E forms' : d.source === 'survey' ? 'Surveys' : 'Records' }))} />
          <ExploreSelect label="Measure" value={spec.measure.type} onChange={type => update({ measure: { type: type as any } })} options={measureOpts.map(o => ({ key: o.type, label: o.label, group: '' }))} />
          <ExploreSelect label="Group by" value={spec.groups[0]} emptyLabel="No breakdown" onChange={key => update({ groups: key ? [key, ...spec.groups.slice(1)] : [] })} options={groups} />
          <ExploreSelect label="Then by" value={spec.groups[1]} emptyLabel="None" disabled={!spec.groups[0]} onChange={key => update({ groups: key ? [spec.groups[0], key] : spec.groups.slice(0, 1) })} options={groups.filter(g => g.key !== spec.groups[0])} />
        </div>
        {chosenMeasure?.needs && ds && <div className="mt-4 grid max-w-2xl gap-4 sm:grid-cols-2"><ExploreSelect label="Measure field" value={spec.measure.field} emptyLabel="Choose a field…" options={measureFields.map(f => ({ key: f.key, label: f.label, group: '' }))} onChange={field => update({ measure: { ...spec.measure, field, value: undefined } })} />
          {spec.measure.type === MEASURE.pctCategory && spec.measure.field && <ExploreValue ds={ds} field={`f:${spec.measure.field}`} label="Category to measure" value={spec.measure.value} onChange={value => update({ measure: { ...spec.measure, value } })} />}
        </div>}
        <div className="mt-5 border-t pt-4 grid items-end gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <div className="space-y-1.5"><label htmlFor="period-from" className="text-xs font-medium text-muted-foreground">From</label><Input id="period-from" type="date" value={spec.date_from ?? ''} disabled={!ds?.has_date} onChange={e => update({ date_from: e.target.value || null })} /></div>
          <div className="space-y-1.5"><label htmlFor="period-to" className="text-xs font-medium text-muted-foreground">To</label><Input id="period-to" type="date" value={spec.date_to ?? ''} disabled={!ds?.has_date} onChange={e => update({ date_to: e.target.value || null })} /></div>
          <ExploreSelect label="Programme" value={spec.program_id} emptyLabel="All programmes I can see" disabled={!ds?.has_programme} options={(programs.data ?? []).map(p => ({ key: p.id, label: p.name, group: '' }))} onChange={program_id => update({ program_id: program_id || null })} />
          <div className="space-y-1.5"><label htmlFor="county" className="text-xs font-medium text-muted-foreground">County</label><Input id="county" placeholder="All counties" value={spec.county ?? ''} onChange={e => update({ county: e.target.value || null })} disabled={!ds?.dimensions.some(d => d.key === 'county')} /></div>
          <div className="flex items-center gap-2 pb-2"><Switch id="compare-period" checked={!!spec.compare} disabled={!spec.date_from || !spec.date_to} onCheckedChange={compare => update({ compare })} /><label htmlFor="compare-period" className="text-sm">Compare previous period</label></div>
        </div>
        {spec.filters.length > 0 && ds && <div className="mt-4 space-y-3">{spec.filters.map((f, i) => <div key={i} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
          <ExploreSelect label={`Filter ${i + 1} field`} value={f.field} options={filterOptions(ds)} emptyLabel="Choose field…" onChange={field => updateFilter(i, { field, op: opsFor(fieldTypeOf(ds, field))[0], value: '' })} />
          <ExploreSelect label={`Filter ${i + 1} condition`} value={f.op} options={opsFor(fieldTypeOf(ds, f.field)).map(op => ({ key: op, label: OP_LABELS[op], group: '' }))} onChange={op => updateFilter(i, { op })} />
          {opNeedsValue(f.op) ? <ExploreValue ds={ds} field={f.field} value={f.value} label={`Filter ${i + 1} value`} onChange={value => updateFilter(i, { value })} /> : <div />}
          <Button variant="ghost" size="icon" aria-label={`Remove filter ${i + 1}`} onClick={() => update({ filters: spec.filters.filter((_, n) => n !== i) })}><X className="h-4 w-4" /></Button>
        </div>)}</div>}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><Button variant="ghost" size="sm" disabled={spec.filters.length >= 12 || !ds} onClick={() => update({ filters: [...spec.filters, { field: '', op: 'eq', value: '' }] })}><Plus className="h-4 w-4" />Add filter</Button><p className="text-xs text-muted-foreground">{ds?.grain} · {ds?.has_beneficiary ? 'Beneficiary breakdowns joined automatically' : 'Record-level analysis'}</p></div>
      </section>
      <section className="mt-6" aria-label="Answer">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-semibold">{mLabel}{g1 ? ` by ${g1}` : ''}{g2 ? ` and ${g2}` : ''}</h2>{spec.compare && query.data?.period.previous_from && <p className="mt-1 text-xs text-muted-foreground">Previous period: {query.data.period.previous_from} to {query.data.period.previous_to}</p>}</div>
          <div className="flex items-end gap-2"><div className="w-40"><ExploreSelect label="Chart" value={spec.chart ?? CHART.auto} onChange={chart => update({ chart: chart as ChartKind })} options={Object.entries(CHART_LABELS).map(([key, label]) => ({ key, label, group: '' }))} /></div><Button variant="outline" size="icon" aria-label="Download CSV" disabled={!query.data || query.isFetching || query.data.truncated || !can.exportReports} onClick={() => download('csv')}><Download className="h-4 w-4" /></Button><Button variant="outline" disabled={!query.data || query.isFetching || query.data.truncated || !can.exportReports} onClick={() => download('xlsx')}>Excel</Button></div>
        </div>
        {!ready ? <div className="rounded-lg border border-dashed py-12 text-center text-sm text-muted-foreground">Choose a dataset, then complete the measure and any filters to see your answer.</div>
          : query.isLoading || query.isFetching ? <Skeleton className="h-72 w-full" />
          : query.isError ? <div role="alert" className="rounded-lg border p-5"><p className="text-destructive">{(query.error as Error).message}</p><Button variant="outline" className="mt-3" onClick={() => { void query.refetch(); }}>Retry question</Button></div>
          : query.data ? <><div className="rounded-xl border bg-card p-4 md:p-5"><ExploreChart result={query.data} kind={kind} g1Label={g1} g2Label={g2} measureLabel={mLabel} measureType={spec.measure.type} /></div><div className="mt-5"><ExploreTable result={query.data} g1Label={g1} g2Label={g2} measureLabel={mLabel} measureType={spec.measure.type} /></div>{query.data.truncated && <p className="mt-3 text-sm text-warning">This question has more than 2,000 groups. Add a filter or use a broader breakdown before exporting.</p>}</> : null}
        <p className="mt-4 flex items-start gap-2 text-xs text-muted-foreground"><ShieldCheck className="h-4 w-4 shrink-0" />Only your permitted data is included. Groups below 5 distinct people show &lt;5, including in exports. Attendance rates are percentages of attendance records with a recorded yes/no, not percentages of distinct people.</p>
      </section>
    </>}
    {saveOpen && <SaveExploreView spec={spec} viewId={viewId} onClose={() => setSaveOpen(false)} onSaved={id => setParams(p => { const n = new URLSearchParams(p); n.set('view', id); return n; })} />}
    {pinOpen && viewId && <PinExploreView viewId={viewId} onClose={() => setPinOpen(false)} />}
  </main>;
}
