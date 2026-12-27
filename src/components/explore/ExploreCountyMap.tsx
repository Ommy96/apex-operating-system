import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus, Minus, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import boundaries from '@/assets/kenya-counties.geojson.asset.json';
import { formatValue, type ExploreResult, type MeasureType } from '@/lib/explore';

interface Feature { type: string; properties: { name: string }; geometry: { type: string; coordinates: any[] } }
const normal = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
const project = ([lon, lat]: number[]) => [(lon - 33.8) * 45, (5.8 - lat) * 45];
function polygonPath(f: Feature) {
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  return polys.flatMap((p: number[][][]) => p.map(r => r.map((point, i) => { const [x, y] = project(point); return `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`; }).join('') + 'Z')).join('');
}

/** Public county outlines with already-protected aggregate cells. No person locations or new data reader. */
export function ExploreCountyMap({ result, measureType }: { result: ExploreResult; measureType: MeasureType }) {
  const geo = useQuery({ queryKey: ['explore-public-county-boundaries'], staleTime: Infinity, queryFn: async (): Promise<{ features: Feature[] }> => {
    const res = await fetch(boundaries.url); if (!res.ok) throw new Error('County boundaries could not be loaded.'); return res.json();
  } });
  const [active, setActive] = useState<string | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const state = useRef({ z: 1, x: 0, y: 0 });
  const [transform, setTransform] = useState(state.current);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const apply = (v: typeof state.current) => { state.current = v; setTransform(v); };
  const zoom = (factor: number, px = 225, py = 240) => { const old = state.current; const z = Math.min(6, Math.max(1, old.z * factor)); const k = z / old.z; apply({ z, x: px - (px - old.x) * k, y: py - (py - old.y) * k }); };
  const point = (x: number, y: number) => { const r = svg.current!.getBoundingClientRect(); const scale = Math.min(r.width / 450, r.height / 480); return { x: (x - r.left - (r.width - 450 * scale) / 2) / scale, y: (y - r.top - (r.height - 480 * scale) / 2) / scale }; };
  useEffect(() => {
    const el = svg.current; if (!el) return;
    const wheel = (e: WheelEvent) => { e.preventDefault(); const p = point(e.clientX, e.clientY); const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1); zoom(Math.exp(-dy * 0.0015), p.x, p.y); };
    el.addEventListener('wheel', wheel, { passive: false }); return () => el.removeEventListener('wheel', wheel);
  }, [geo.data]);
  const index = useMemo(() => new Map(result.cells.map(c => [normal(c.g1 ?? ''), c])), [result.cells]);
  const paths = useMemo(() => (geo.data?.features ?? []).map(f => ({ name: f.properties.name, path: polygonPath(f) })), [geo.data]);
  const max = Math.max(1, ...result.cells.filter(c => !c.suppressed).map(c => c.value ?? 0));
  const cell = active ? index.get(normal(active)) : undefined;
  const unmatched = result.cells.filter(c => !geo.data?.features.some(f => normal(f.properties.name) === normal(c.g1 ?? '')));
  if (geo.isLoading) return <Skeleton className="h-96 w-full" />;
  if (geo.isError) return <p className="py-8 text-sm text-destructive">{(geo.error as Error).message} <button className="underline" onClick={() => { void geo.refetch(); }}>Retry</button></p>;
  return <div>
    <div className="flex items-center justify-between gap-3"><p className="text-xs text-muted-foreground">County view · darker shading means a higher value</p><div className="flex gap-1"><Button variant="outline" size="icon" aria-label="Zoom in" onClick={() => zoom(1.3)}><Plus className="h-4 w-4" /></Button><Button variant="outline" size="icon" aria-label="Zoom out" onClick={() => zoom(1/1.3)}><Minus className="h-4 w-4" /></Button><Button variant="outline" size="icon" aria-label="Reset map" onClick={() => apply({ z: 1, x: 0, y: 0 })}><RotateCcw className="h-4 w-4" /></Button></div></div>
    <svg ref={svg} role="img" aria-label="County choropleth map" viewBox="0 0 450 480" className="mt-2 h-96 w-full overflow-hidden rounded-lg bg-muted/20" style={{ touchAction: 'none' }}
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); pointers.current.set(e.pointerId, point(e.clientX, e.clientY)); }}
      onPointerMove={e => {
        const old = pointers.current.get(e.pointerId); if (!old) return; const next = point(e.clientX, e.clientY);
        if (pointers.current.size === 2) { const other = Array.from(pointers.current.entries()).find(([id]) => id !== e.pointerId)![1]; const before = Math.hypot(old.x-other.x, old.y-other.y); const after = Math.hypot(next.x-other.x, next.y-other.y); if (before > 0) zoom(after/before,(next.x+other.x)/2,(next.y+other.y)/2); }
        else apply({ ...state.current, x: state.current.x + next.x-old.x, y: state.current.y+next.y-old.y });
        pointers.current.set(e.pointerId,next);
      }} onPointerUp={e => pointers.current.delete(e.pointerId)} onPointerCancel={e => pointers.current.delete(e.pointerId)}>
      <defs><pattern id="explore-protected" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 5L5 0" stroke="hsl(var(--muted-foreground))" strokeWidth="1" /></pattern></defs>
      <g transform={`translate(${transform.x} ${transform.y}) scale(${transform.z})`}>{paths.map(f => {
        const c = index.get(normal(f.name)); const fill = c?.suppressed ? 'url(#explore-protected)' : c?.value != null ? `hsl(var(--primary) / ${0.12 + 0.75 * c.value/max})` : 'hsl(var(--muted))';
        const label = `${f.name}: ${c ? formatValue(c.value,c.suppressed,measureType) : 'No matching records'}`;
        return <path key={f.name} d={f.path} fill={fill} stroke="hsl(var(--background))" strokeWidth={0.75} fillRule="evenodd" tabIndex={0} role="button" aria-label={label} onFocus={() => setActive(f.name)} onMouseEnter={() => setActive(f.name)} onClick={() => setActive(f.name)}><title>{label}</title></path>;
      })}</g>
    </svg>
    <p className="mt-2 text-sm tabular-nums">{active ? `${active}: ${cell ? formatValue(cell.value,cell.suppressed,measureType) : 'No matching records'}` : 'Select a county to read its value. Hatched counties are protected (<5).'}</p>
    {unmatched.length>0 && <p className="mt-1 text-xs text-muted-foreground">{unmatched.length} location values have no matching county outline and remain in the table.</p>}
    <p className="mt-3 text-[11px] text-muted-foreground">Boundaries: <a className="underline" href="https://data.humdata.org/dataset/ken-geoboundaries-subnational-administrative-boundaries/resource/131419b7-30ea-4d7d-a72b-e9cf6dcb4fb1" target="_blank" rel="noreferrer">geoBoundaries / HDX, CC BY 4.0</a>. Outlines are simplified for display; not for surveying.</p>
  </div>;
}
