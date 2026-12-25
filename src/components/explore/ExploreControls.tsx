import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { useExploreFieldValues } from '@/hooks/useExplore';
import { FIELD_TYPE, fieldTypeOf, type ExploreDataset, type Option } from '@/lib/explore';

export function ExploreSelect({ label, value, options, onChange, emptyLabel, disabled }: { label: string; value?: string | null; options: Option[]; onChange: (key: string) => void; emptyLabel?: string; disabled?: boolean }) {
  const groups = Array.from(new Set(options.map(o => o.group)));
  return <div className="min-w-0 space-y-1.5"><label className="text-xs font-medium text-muted-foreground">{label}</label>
    <Select value={value || '__none'} onValueChange={v => onChange(v === '__none' ? '' : v)} disabled={disabled}>
      <SelectTrigger aria-label={label} className="w-full"><SelectValue placeholder={emptyLabel ?? 'Choose…'} /></SelectTrigger>
      <SelectContent>{emptyLabel && <SelectItem value="__none">{emptyLabel}</SelectItem>}{groups.map(g => <SelectGroup key={g}>{g && <SelectLabel>{g}</SelectLabel>}{options.filter(o => o.group === g).map(o => <SelectItem key={o.key} value={o.key}>{o.label}</SelectItem>)}</SelectGroup>)}</SelectContent>
    </Select>
  </div>;
}

export function ExploreValue({ ds, field, value, label, onChange }: { ds: ExploreDataset; field: string; value?: string; label: string; onChange: (v: string) => void }) {
  const type = fieldTypeOf(ds, field);
  const category = [FIELD_TYPE.category, FIELD_TYPE.multi].includes(type as any);
  const values = useExploreFieldValues(ds.key, field, category);
  if (type === FIELD_TYPE.yesno) return <ExploreSelect label={label} value={value} onChange={onChange} emptyLabel="Choose…" options={[{ key: 'Yes', label: 'Yes', group: '' }, { key: 'No', label: 'No', group: '' }]} />;
  if (category) return <div><ExploreSelect label={label} value={value} onChange={onChange} emptyLabel={values.isLoading ? 'Loading values…' : 'Choose…'} options={(values.data ?? []).map(v => ({ key: v, label: v, group: '' }))} />{values.isError && <p className="mt-1 text-xs text-destructive">Could not load choices. <button type="button" className="underline" onClick={() => { void values.refetch(); }}>Retry</button></p>}</div>;
  return <div className="space-y-1.5"><label className="text-xs font-medium text-muted-foreground">{label}</label><Input aria-label={label} type={type === FIELD_TYPE.number ? 'number' : type === FIELD_TYPE.date ? 'date' : 'text'} value={value ?? ''} onChange={e => onChange(e.target.value)} /></div>;
}
