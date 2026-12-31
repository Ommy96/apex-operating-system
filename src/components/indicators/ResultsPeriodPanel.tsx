import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { useResultsFramework } from '@/hooks/useResultsFramework';
import { usePermissions } from '@/hooks/usePermissions';
import { useCalculatedIndicator } from '@/hooks/useCalculatedIndicator';
import { exportToCsv, exportToXlsx } from '@/lib/analyticsExport';
import { OUTCOME_EVIDENCE_WARNING, resultExportRow } from '@/lib/resultsFramework';
import { INDICATOR_STATUS_CLASS, INDICATOR_STATUS_LABELS, normaliseStatus, reportingPeriods, trendIsGood, type IndicatorDefinition } from '@/lib/calculatedIndicators';
import { IndicatorCalculationBuilder } from '@/components/indicators/IndicatorCalculationBuilder';
import { ExploreSelect } from '@/components/explore/ExploreControls';
import { Download, Check, Calculator, Settings, ArrowUp, ArrowDown, Minus } from 'lucide-react';

export function ResultsPeriodPanel({ indicatorId, organizationId, definition = null }: { indicatorId: string; organizationId?: string; definition?: IndicatorDefinition | null }) {
  const today = new Date().toISOString().slice(0, 10);
  const periods = definition ? reportingPeriods(definition, today) : [];
  const [start, setStart] = useState(periods[0]?.start ?? today.slice(0, 7) + '-01');
  const [end, setEnd] = useState(periods[0]?.end ?? today);
  const [reason, setReason] = useState('');
  const [configuring, setConfiguring] = useState(false);
  const { preview, approved, approve } = useResultsFramework(indicatorId, start, end, organizationId);
  const { computePeriod } = useCalculatedIndicator(indicatorId);
  const { can, hasPermission } = usePermissions();
  const canApprove = hasPermission('reports', 'approve', 'reports');
  const previous = approved.data?.find(s => s.period_start === start && s.period_end === end);
  const displayed = previous?.snapshot ?? preview.data;
  const status = normaliseStatus(displayed?.status);
  const TrendIcon = displayed?.trend === 'up' ? ArrowUp : displayed?.trend === 'down' ? ArrowDown : Minus;
  const goodTrend = trendIsGood(displayed?.trend ?? null, displayed?.direction ?? 'neutral');
  const sourceCells = displayed?.disaggregations?.filter(c => !c.is_total) ?? [];
  const exported = displayed ? [{ ...resultExportRow(displayed), disaggregations: undefined, quality: undefined }] : [];
  const breakdownExport = sourceCells.map(c => ({ Breakdown: c.g1 ?? '', 'Then by': c.g2 ?? '', Value: c.suppressed ? '<5' : c.value, Numerator: c.suppressed ? '<5' : c.numerator, Denominator: c.suppressed ? '<5' : c.denominator, Protected: c.suppressed }));

  return <section className="space-y-4 py-4">
    <p className="border-l-4 border-warning pl-3 text-sm font-medium">{OUTCOME_EVIDENCE_WARNING}</p>
    <div className="flex flex-wrap justify-between gap-3 rounded-lg border bg-card p-4">
      <div><h3 className="text-sm font-semibold">{definition ? 'Calculated from source data' : 'Indicator calculation'}</h3>
        <p className="mt-1 text-xs text-muted-foreground">{definition ? 'Refreshed nightly at 02:14 UTC. Source changes update the next draft calculation; approved periods stay locked.' : 'Use the Explore builder to calculate this indicator from the data you already collect. Existing manual measurements are preserved.'}</p></div>
      {can.manageIndicators && <Button variant="outline" onClick={() => setConfiguring(v => !v)}><Settings className="h-4 w-4 mr-2" />{configuring ? 'Close calculation' : definition ? 'Edit calculation' : 'Configure calculation'}</Button>}
    </div>
    {configuring && <div className="rounded-lg border p-4"><IndicatorCalculationBuilder key={JSON.stringify(definition)} indicatorId={indicatorId} initial={definition} hasApprovedPeriods={!!approved.data?.length} onSaved={() => setConfiguring(false)} /></div>}
    <div className="flex flex-wrap gap-3 items-end">
      {!!periods.length && <div className="min-w-60"><ExploreSelect label="Reporting period" value={`${start}|${end}`} options={periods.map(p => ({ key: `${p.start}|${p.end}`, label: p.label, group: '' }))} emptyLabel="Custom period" onChange={value => { const p = periods.find(p => `${p.start}|${p.end}` === value); if (p) { setStart(p.start); setEnd(p.end); } }} /></div>}
      <div><Label htmlFor="result-start">Period start</Label><Input id="result-start" type="date" value={start} onChange={e => setStart(e.target.value)} /></div>
      <div><Label htmlFor="result-end">Period end</Label><Input id="result-end" type="date" value={end} onChange={e => setEnd(e.target.value)} /></div>
      {definition && can.manageIndicators && <Button variant="outline" disabled={computePeriod.isPending || !!previous || !start || !end || start > end} onClick={() => computePeriod.mutate({ start, end })}><Calculator className="h-4 w-4 mr-2" />{computePeriod.isPending ? 'Computing…' : 'Compute draft'}</Button>}
      {displayed && can.exportReports && <><Button variant="outline" onClick={() => exportToCsv([...exported, ...breakdownExport], 'indicator-results')}><Download className="h-4 w-4 mr-2" />CSV</Button><Button variant="outline" onClick={() => exportToXlsx({ Results: exported, Disaggregations: breakdownExport, Quality: (displayed.quality?.flags ?? []).map(Flag => ({ Flag })) }, 'indicator-results')}>Excel</Button></>}
    </div>
    {preview.isLoading || approved.isLoading ? <Skeleton className="h-28" /> : displayed && <div className="space-y-3 border-y py-4">
      <div className="flex flex-wrap items-center gap-2"><Badge variant={previous ? 'default' : 'outline'}>{previous ? `Approved · version ${previous.version} · locked` : definition ? 'Computed draft · not approved' : 'Unapproved preview'}</Badge>
        {displayed.computed && <Badge variant="outline" className={INDICATOR_STATUS_CLASS[status]}>{INDICATOR_STATUS_LABELS[status]}</Badge>}
        {displayed.trend && <span className={`inline-flex items-center gap-1 text-xs ${goodTrend == null ? 'text-muted-foreground' : goodTrend ? 'text-success' : 'text-destructive'}`}><TrendIcon className="h-4 w-4" />vs last computed period ({displayed.previous ?? 'Unavailable'})</span>}
      </div>
      <dl className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">{Object.entries({ Actual: displayed.current, Baseline: displayed.baseline, Target: displayed.target, Achievement: displayed.percent == null ? null : `${displayed.percent.toFixed(1)}%`, Numerator: displayed.numerator, Denominator: displayed.denominator }).map(([label, value]) => <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="font-semibold">{value ?? 'Unavailable / protected'}</dd></div>)}</dl>
      <p className="text-sm">{displayed.definition}</p><p className="text-xs text-muted-foreground">{displayed.period_start} – {displayed.period_end} · {displayed.limitations}</p>
      {sourceCells.length > 0 && <div className="overflow-x-auto"><table className="w-full text-sm"><caption className="pb-2 text-left font-semibold">Required disaggregations</caption><thead className="border-b text-left text-xs text-muted-foreground"><tr><th className="py-2">Breakdown</th><th>Then by</th><th>Value</th><th>Numerator</th><th>Denominator</th></tr></thead><tbody>{sourceCells.map((c, i) => <tr key={i} className="border-b"><td className="py-2">{c.g1}</td><td>{c.g2 ?? '—'}</td><td>{c.suppressed ? '<5' : c.value ?? 'Unavailable'}</td><td>{c.suppressed ? '<5' : c.numerator ?? '—'}</td><td>{c.suppressed ? '<5' : c.denominator ?? '—'}</td></tr>)}</tbody></table><p className="mt-2 text-xs text-muted-foreground">Small cells and totals that could reveal them are withheld, including in exports.</p></div>}
      {displayed.quality && <div className="rounded-lg border p-3 text-sm"><h4 className="font-semibold">Source data quality</h4>
        {!!displayed.quality.flags?.length && <Badge variant="outline" className="mt-2 border-warning/30 text-warning">Review source quality</Badge>}
        <ul className="mt-2 list-disc pl-5 text-xs">{(displayed.quality.flags ?? []).map(f => <li key={f}>{f}</li>)}</ul>
        {!displayed.quality.flags?.length && <p className="mt-1 text-xs text-muted-foreground">No issue detected by the checks currently available. This is not a full data-quality review.</p>}
        {displayed.quality.profile && <p className="mt-2 text-xs text-muted-foreground">Source completeness uses the all-time scoped dataset profile, not just this reporting period.</p>}
        <p className="mt-2 text-xs text-muted-foreground">Late submissions: {displayed.quality.late_submissions ?? 'Not assessed'} · Duplicates: {displayed.quality.duplicates ?? 'Not assessed'}</p>
      </div>}
    </div>}
    {preview.error && <p role="alert" className="text-sm text-destructive">{preview.error.message}</p>}
    {approved.error && <p role="alert" className="text-sm text-destructive">{approved.error.message}</p>}
    {previous && preview.data && <p className="text-sm text-muted-foreground">Live actual: {preview.data.current ?? 'Unavailable / protected'} · approved actual: {previous.snapshot.current ?? 'Unavailable / protected'}. Source edits do not change the approved version.</p>}
    {canApprove && <div className="flex flex-wrap gap-3 items-end">{previous && <div className="flex-1 min-w-48"><Label htmlFor="amendment-reason">Amendment reason</Label><Input id="amendment-reason" value={reason} onChange={e => setReason(e.target.value)} /></div>}<Button disabled={approve.isPending || !preview.data || !!preview.error || (previous && !reason.trim())} onClick={() => approve.mutate({ amends: previous?.id, reason }, { onSuccess: () => setReason('') })}><Check className="h-4 w-4 mr-2" />{approve.isPending ? 'Approving…' : previous ? 'Approve amendment' : 'Approve period'}</Button></div>}
    <h3 className="font-semibold text-sm">Approved history</h3>
    {approved.data?.map(s => <article key={s.id} className="border-b py-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><span>{s.period_start} – {s.period_end} · v{s.version} · {s.snapshot.current ?? 'Unavailable / protected'} {s.snapshot.unit}</span>{can.exportReports && <Button size="sm" variant="ghost" onClick={() => exportToCsv([{ ...resultExportRow(s.snapshot), version: s.version, amendment_reason: s.amendment_reason }], 'approved-result')}>Export</Button>}</div>{s.amendment_reason && <p className="text-muted-foreground">{s.amendment_reason}</p>}</article>)}
  </section>;
}
