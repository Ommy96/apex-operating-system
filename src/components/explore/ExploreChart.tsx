import { ExploreCountyMap } from './ExploreCountyMap';
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import {
  CHART, EXPLORE_PAGE_SIZE, MAX_SERIES, SUPPRESSED_LABEL, changePct, formatValue, isPercent, pivot, previousByCell, previousFor,
  type ChartKind, type ExploreResult, type MeasureType,
} from '@/lib/explore';

const colour = (i: number) => `hsl(var(--${['primary','info','warning','destructive','success','muted-foreground'][i % 6]}))`;
const axis = { fontSize: 12, fill: 'hsl(var(--muted-foreground))' };
const tooltipStyle = { background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', borderRadius: 8, color: 'hsl(var(--popover-foreground))', fontSize: 12 };

interface Props { result: ExploreResult; kind: ChartKind; g1Label?: string; g2Label?: string; measureLabel: string; measureType: MeasureType; height?: number }

export function ExploreChart({ result, kind, g1Label, g2Label, measureLabel, measureType, height = 320 }: Props) {
  const unit = isPercent(measureType) ? '%' : '';
  const total = result.total;
  if (kind === CHART.table) return null;
  if (kind === CHART.map) return !g2Label && g1Label === 'County' ? <ExploreCountyMap result={result} measureType={measureType} /> : <p className="py-8 text-sm text-muted-foreground">The map supports one county breakdown. Other breakdowns are shown in the table.</p>;
  if (kind === CHART.number || !g1Label) {
    const prev = result.previous_total;
    const change = total && prev && !total.suppressed && !prev.suppressed ? changePct(total.value, prev.value) : null;
    return <div className="py-6">
      <p className="text-sm text-muted-foreground">{measureLabel}</p>
      <p className="mt-1 text-4xl font-semibold tabular-nums text-foreground">{formatValue(total?.value, !!total?.suppressed, measureType)}</p>
      {prev && <p className="mt-2 text-sm text-muted-foreground tabular-nums">Previous period: {formatValue(prev.value, prev.suppressed, measureType)}{change != null && <span className="ml-2 font-medium text-foreground">{change > 0 ? '+' : ''}{change}%</span>}</p>}
    </div>;
  }
  if (!result.cells.length) return <p className="py-10 text-center text-sm text-muted-foreground">No records match this question.</p>;

  const hidden = result.cells.filter(c => c.suppressed).length;
  const note = hidden > 0 && <p className="mt-2 text-xs text-muted-foreground">{hidden} {hidden === 1 ? 'group is' : 'groups are'} not drawn because {hidden === 1 ? 'it represents' : 'they represent'} fewer than {result.minimum_cell_size} people ({SUPPRESSED_LABEL}).</p>;

  if (!g2Label) {
    const prev = previousByCell(result);
    const data = result.cells.map(c => { const p = previousFor(prev, c); return { name: c.g1 ?? 'All', value: c.suppressed ? null : c.value, previous: p && !p.suppressed ? p.value : null }; });
    const hasPrev = !!result.previous_cells;
    const Chart = kind === CHART.line ? LineChart : BarChart;
    return <div><div style={{ height }} role="img" aria-label={`${measureLabel} by ${g1Label}`}>
      <ResponsiveContainer width="100%" height="100%">
        <Chart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
          <XAxis dataKey="name" tick={axis} interval="preserveStartEnd" />
          <YAxis tick={axis} unit={unit} allowDecimals={isPercent(measureType)} />
          <Tooltip contentStyle={tooltipStyle} />
          {hasPrev && <Legend wrapperStyle={{ fontSize: 12 }} />}
          {kind === CHART.line
            ? <><Line isAnimationActive={false} type="monotone" dataKey="value" name={measureLabel} stroke={colour(0)} strokeWidth={2} dot={false} connectNulls={false} />{hasPrev && <Line isAnimationActive={false} type="monotone" dataKey="previous" name="Previous period" stroke={colour(5)} strokeDasharray="4 4" strokeWidth={2} dot={false} />}</>
            : <><Bar isAnimationActive={false} dataKey="value" name={measureLabel} fill={colour(0)} radius={[4, 4, 0, 0]} />{hasPrev && <Bar isAnimationActive={false} dataKey="previous" name="Previous period" fill={colour(5)} radius={[4, 4, 0, 0]} />}</>}
        </Chart>
      </ResponsiveContainer>
    </div>{note}</div>;
  }

  const p = pivot(result.cells);
  if (kind === CHART.heatmap) {
    const max = Math.max(1, ...result.cells.map(c => c.value ?? 0));
    return <div><div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead><tr><th className="p-2 text-left text-xs font-medium text-muted-foreground">{g1Label} \ {g2Label}</th>{p.cols.map(c => <th key={c} className="p-2 text-right text-xs font-medium text-muted-foreground">{c}</th>)}</tr></thead>
        <tbody>{p.rows.map(r => <tr key={r} className="border-t"><th className="p-2 text-left font-medium text-foreground">{r}</th>{p.cols.map(c => {
          const cell = p.get(r, c);
          const strength = cell && !cell.suppressed && cell.value != null ? 0.08 + 0.5 * (cell.value / max) : 0;
          return <td key={c} className="p-2 text-right tabular-nums text-foreground" style={{ background: strength ? `hsl(var(--primary) / ${strength.toFixed(2)})` : undefined }}>{cell ? formatValue(cell.value, cell.suppressed, measureType) : '—'}</td>;
        })}</tr>)}</tbody>
      </table>
    </div>{note}</div>;
  }
  const series = p.cols.slice(0, MAX_SERIES);
  const Chart = kind === CHART.line ? LineChart : BarChart;
  return <div><div style={{ height }} role="img" aria-label={`${measureLabel} by ${g1Label} and ${g2Label}`}>
    <ResponsiveContainer width="100%" height="100%">
      <Chart data={p.data} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
        <XAxis dataKey="name" tick={axis} interval="preserveStartEnd" />
        <YAxis tick={axis} unit={unit} />
        <Tooltip contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        {series.map((s, i) => kind === CHART.line
          ? <Line isAnimationActive={false} key={s} type="monotone" dataKey={s} stroke={colour(i)} strokeWidth={2} dot={false} />
          : <Bar isAnimationActive={false} key={s} dataKey={s} fill={colour(i)} stackId={isPercent(measureType) ? undefined : 'a'} />)}
      </Chart>
    </ResponsiveContainer>
  </div>
  {p.cols.length > MAX_SERIES && <p className="mt-2 text-xs text-muted-foreground">Showing the first {MAX_SERIES} of {p.cols.length} {g2Label} values. The table lists all of them.</p>}
  {note}</div>;
}

export function ExploreTable({ result, g1Label, g2Label, measureLabel, measureType }: Omit<Props, 'kind' | 'height'>) {
  const [page, setPage] = useState(0);
  const prev = previousByCell(result);
  const hasPrev = !!result.previous_cells;
  const pages = Math.max(1, Math.ceil(result.cells.length / EXPLORE_PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const rows = result.cells.slice(current * EXPLORE_PAGE_SIZE, (current + 1) * EXPLORE_PAGE_SIZE);
  if (!g1Label) return null;
  return <div>
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader><TableRow>
          <TableHead>{g1Label}</TableHead>{g2Label && <TableHead>{g2Label}</TableHead>}
          <TableHead className="text-right">{measureLabel}</TableHead>
          {result.people_unit && <TableHead className="text-right">People</TableHead>}
          {hasPrev && <><TableHead className="text-right">Previous period</TableHead><TableHead className="text-right">Change</TableHead></>}
        </TableRow></TableHeader>
        <TableBody>{rows.map((c, i) => {
          const p = previousFor(prev, c);
          const change = p && !p.suppressed && !c.suppressed ? changePct(c.value, p.value) : null;
          return <TableRow key={`${c.g1}-${c.g2}-${i}`}>
            <TableCell className="font-medium">{c.g1 ?? 'All'}</TableCell>{g2Label && <TableCell>{c.g2 ?? 'All'}</TableCell>}
            <TableCell className="text-right tabular-nums">{formatValue(c.value, c.suppressed, measureType)}</TableCell>
            {result.people_unit && <TableCell className="text-right tabular-nums">{c.suppressed ? SUPPRESSED_LABEL : c.people?.toLocaleString() ?? '—'}</TableCell>}
            {hasPrev && <><TableCell className="text-right tabular-nums">{p ? formatValue(p.value, p.suppressed, measureType) : '—'}</TableCell><TableCell className="text-right tabular-nums">{change == null ? '—' : `${change > 0 ? '+' : ''}${change}%`}</TableCell></>}
          </TableRow>;
        })}</TableBody>
      </Table>
    </div>
    {pages > 1 && <div className="mt-3 flex items-center justify-between text-sm text-muted-foreground">
      <span>Rows {current * EXPLORE_PAGE_SIZE + 1}–{Math.min(result.cells.length, (current + 1) * EXPLORE_PAGE_SIZE)} of {result.cells.length}</span>
      <div className="flex gap-2"><Button variant="outline" size="sm" disabled={current === 0} onClick={() => setPage(current - 1)}>Previous</Button><Button variant="outline" size="sm" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>Next</Button></div>
    </div>}
  </div>;
}
