import { useState } from 'react';
import { Plus, X, Calculator } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import { ExploreSelect, ExploreValue } from '@/components/explore/ExploreControls';
import { useExploreCatalogue } from '@/hooks/useExplore';
import { MEASURE, OP_LABELS, defaultSpec, fieldTypeOf, filterOptions, measureOptions, normaliseSpec, opNeedsValue, opsFor, specReady, type ExploreDataset, type ExploreSpec } from '@/lib/explore';
import { INDICATOR_PERIOD, INDICATOR_PERIOD_LABELS, MAX_DISAGGREGATIONS, RATIO_SCALE, REQUIRED_DISAGGREGATIONS, definitionProblem, emptyDefinition, ratioMeasureAllowed, type IndicatorDefinition, type IndicatorPeriod } from '@/lib/calculatedIndicators';
import { useCalculatedIndicator } from '@/hooks/useCalculatedIndicator';

/** One side of the calculation, built with the same pieces as Explore. */
function ViewFields({ title, spec, datasets, onChange, countsOnly }: { title: string; spec: ExploreSpec; datasets: ExploreDataset[]; onChange: (s: ExploreSpec) => void; countsOnly: boolean }) {
  const ds = datasets.find(d => d.key === spec.dataset);
  const measures = measureOptions(ds).filter(o => !countsOnly || ratioMeasureAllowed(o.type));
  const chosen = measures.find(o => o.type === spec.measure.type);
  const fields = ds?.fields.filter(f => chosen?.needs?.includes(f.type)) ?? [];
  const setFilter = (i: number, patch: Partial<ExploreSpec['filters'][number]>) => onChange({ ...spec, filters: spec.filters.map((f, n) => n === i ? { ...f, ...patch } : f) });
  return <fieldset className="space-y-3 rounded-lg border p-4"><legend className="px-1 text-sm font-semibold">{title}</legend>
    <div className="grid gap-3 sm:grid-cols-2">
      <ExploreSelect label={`${title}: dataset`} value={spec.dataset} options={datasets.filter(d => d.key !== 'indicator_values').map(d => ({ key: d.key, label: d.label, group: d.source === 'form' ? 'M&E forms' : d.source === 'survey' ? 'Surveys' : 'Records' }))}
        onChange={key => { const next = datasets.find(d => d.key === key); if (next) onChange(normaliseSpec({ ...defaultSpec(key), groups: spec.groups }, next)); }} />
      <ExploreSelect label={`${title}: measure`} value={spec.measure.type} options={measures.map(o => ({ key: o.type, label: o.label, group: '' }))} onChange={type => onChange({ ...spec, measure: { type: type as any } })} />
      {chosen?.needs && <ExploreSelect label={`${title}: field`} value={spec.measure.field} emptyLabel="Choose a field…" options={fields.map(f => ({ key: f.key, label: f.label, group: '' }))} onChange={field => onChange({ ...spec, measure: { ...spec.measure, field, value: undefined } })} />}
      {ds && spec.measure.type === MEASURE.pctCategory && spec.measure.field && <ExploreValue ds={ds} field={`f:${spec.measure.field}`} label={`${title}: category`} value={spec.measure.value} onChange={value => onChange({ ...spec, measure: { ...spec.measure, value } })} />}
    </div>
    {ds && spec.filters.map((f, i) => <div key={i} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
      <ExploreSelect label={`${title}: filter ${i + 1} field`} value={f.field} options={filterOptions(ds)} emptyLabel="Choose field…" onChange={field => setFilter(i, { field, op: opsFor(fieldTypeOf(ds, field))[0], value: '' })} />
      <ExploreSelect label={`${title}: filter ${i + 1} condition`} value={f.op} options={opsFor(fieldTypeOf(ds, f.field)).map(op => ({ key: op, label: OP_LABELS[op], group: '' }))} onChange={op => setFilter(i, { op })} />
      {opNeedsValue(f.op) && f.field ? <ExploreValue ds={ds} field={f.field} value={f.value} label={`${title}: filter ${i + 1} value`} onChange={value => setFilter(i, { value })} /> : <div />}
      <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${title} filter ${i + 1}`} onClick={() => onChange({ ...spec, filters: spec.filters.filter((_, n) => n !== i) })}><X className="h-4 w-4" /></Button>
    </div>)}
    <Button type="button" variant="ghost" size="sm" disabled={!ds || spec.filters.length >= 12} onClick={() => onChange({ ...spec, filters: [...spec.filters, { field: '', op: 'eq', value: '' }] })}><Plus className="h-4 w-4" />Add filter</Button>
  </fieldset>;
}

export function IndicatorCalculationBuilder({ indicatorId, initial, hasApprovedPeriods, onSaved }: { indicatorId: string; initial: IndicatorDefinition | null; hasApprovedPeriods: boolean; onSaved: () => void }) {
  const catalogue = useExploreCatalogue();
  const { saveDefinition } = useCalculatedIndicator(indicatorId);
  const [def, setDef] = useState<IndicatorDefinition>(initial ?? emptyDefinition('attendance'));
  const [reason, setReason] = useState('');
  const datasets = catalogue.data ?? [];
  const ds = datasets.find(d => d.key === def.view.dataset);
  const denDs = datasets.find(d => d.key === def.denominator?.dataset);
  const breakdowns = REQUIRED_DISAGGREGATIONS.filter(b => ds?.dimensions.some(d => `d:${d.key}` === b.key));
  const isRatio = !!def.denominator;
  const problem = definitionProblem(def) ?? (!specReady(def.view, ds) ? 'Complete the measure and every filter.' : def.denominator && !specReady(def.denominator, denDs) ? 'Complete the denominator measure and filters.' : hasApprovedPeriods && !reason.trim() ? 'Give a reason: this indicator already has approved periods.' : null);
  const toggleGroup = (key: string, on: boolean) => setDef(d => ({ ...d, view: { ...d.view, groups: on ? [...d.view.groups, key].slice(0, MAX_DISAGGREGATIONS) : d.view.groups.filter(g => g !== key) } }));

  if (catalogue.isLoading) return <Skeleton className="h-64 w-full" />;
  if (catalogue.isError) return <div role="alert" className="rounded-lg border p-4"><p className="text-sm text-destructive">{(catalogue.error as Error).message}</p><Button variant="outline" className="mt-3" onClick={() => { void catalogue.refetch(); }}>Retry</Button></div>;

  return <form className="space-y-5" onSubmit={e => { e.preventDefault(); if (!problem) saveDefinition.mutate({ definition: def, reason }, { onSuccess: onSaved }); }}>
    <ViewFields title={isRatio ? 'Numerator' : 'Value'} spec={def.view} datasets={datasets} countsOnly={isRatio} onChange={view => setDef(d => ({ ...d, view: { ...view, groups: view.groups.filter(g => REQUIRED_DISAGGREGATIONS.some(b => b.key === g)) } }))} />
    <div className="flex items-center gap-2"><Switch id="ratio-toggle" checked={isRatio} onCheckedChange={on => setDef(d => ({ ...d, denominator: on ? defaultSpec(d.view.dataset) : null, view: on && !ratioMeasureAllowed(d.view.measure.type) ? { ...d.view, measure: { type: MEASURE.count } } : d.view }))} /><Label htmlFor="ratio-toggle">Divide by a second view (ratio or % of two counts)</Label></div>
    {def.denominator && <><ViewFields title="Denominator" spec={def.denominator} datasets={datasets} countsOnly onChange={denominator => setDef(d => ({ ...d, denominator: { ...denominator, groups: [] } }))} />
      <div className="max-w-xs"><ExploreSelect label="Show result as" value={def.ratio_scale} options={[{ key: RATIO_SCALE.percentage, label: 'Percentage', group: '' }, { key: RATIO_SCALE.ratio, label: 'Ratio', group: '' }]} onChange={ratio_scale => setDef(d => ({ ...d, ratio_scale }))} /></div></>}
    <fieldset className="space-y-2"><legend className="text-sm font-semibold">Required disaggregations <span className="font-normal text-muted-foreground">(up to {MAX_DISAGGREGATIONS})</span></legend>
      {breakdowns.length === 0 ? <p className="text-sm text-muted-foreground">This dataset is not linked to people, so it cannot be broken down by sex, age, disability or location.</p>
        : <div className="flex flex-wrap gap-x-5 gap-y-2">{breakdowns.map(b => { const on = def.view.groups.includes(b.key); return <label key={b.key} className="flex items-center gap-2 text-sm"><Checkbox checked={on} disabled={!on && def.view.groups.length >= MAX_DISAGGREGATIONS} onCheckedChange={v => toggleGroup(b.key, v === true)} />{b.label}</label>; })}</div>}
    </fieldset>
    <div className="grid gap-4 sm:grid-cols-3">
      <ExploreSelect label="Reporting period" value={def.period} options={(Object.keys(INDICATOR_PERIOD_LABELS) as IndicatorPeriod[]).map(p => ({ key: p, label: INDICATOR_PERIOD_LABELS[p], group: '' }))} onChange={period => setDef(d => ({ ...d, period: period as IndicatorPeriod }))} />
      <div className="space-y-1.5"><Label htmlFor="on-track">On track at (% of target)</Label><Input id="on-track" type="number" min={1} value={def.on_track} onChange={e => setDef(d => ({ ...d, on_track: Number(e.target.value) }))} /></div>
      <div className="space-y-1.5"><Label htmlFor="at-risk">At risk at (% of target)</Label><Input id="at-risk" type="number" min={0} value={def.at_risk} onChange={e => setDef(d => ({ ...d, at_risk: Number(e.target.value) }))} /></div>
    </div>
    {def.period === INDICATOR_PERIOD.termly && <fieldset className="space-y-2"><legend className="text-sm font-semibold">Term dates</legend>
      {def.terms.map((t, i) => <div key={i} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <div className="space-y-1.5"><Label htmlFor={`term-start-${i}`}>Term {i + 1} start</Label><Input id={`term-start-${i}`} type="date" value={t.start} onChange={e => setDef(d => ({ ...d, terms: d.terms.map((x, n) => n === i ? { ...x, start: e.target.value } : x) }))} /></div>
        <div className="space-y-1.5"><Label htmlFor={`term-end-${i}`}>Term {i + 1} end</Label><Input id={`term-end-${i}`} type="date" value={t.end} onChange={e => setDef(d => ({ ...d, terms: d.terms.map((x, n) => n === i ? { ...x, end: e.target.value } : x) }))} /></div>
        <Button type="button" variant="ghost" size="icon" aria-label={`Remove term ${i + 1}`} onClick={() => setDef(d => ({ ...d, terms: d.terms.filter((_, n) => n !== i) }))}><X className="h-4 w-4" /></Button>
      </div>)}
      <Button type="button" variant="outline" size="sm" onClick={() => setDef(d => ({ ...d, terms: [...d.terms, { start: '', end: '' }] }))}><Plus className="h-4 w-4" />Add term</Button>
    </fieldset>}
    {hasApprovedPeriods && <div className="space-y-1.5"><Label htmlFor="definition-reason">Reason for changing the calculation</Label><Input id="definition-reason" value={reason} onChange={e => setReason(e.target.value)} placeholder="Approved periods keep their approved figures." /></div>}
    {problem && <p className="text-sm text-muted-foreground">{problem}</p>}
    <Button type="submit" disabled={!!problem || saveDefinition.isPending}><Calculator className="h-4 w-4 mr-2" />{saveDefinition.isPending ? 'Saving…' : 'Save calculation'}</Button>
  </form>;
}
