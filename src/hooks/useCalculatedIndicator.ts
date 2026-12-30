import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { achievementPercentage } from '@/lib/resultsFramework';
import { readDefinition, statusFromAchievement, toServerDefinition, type IndicatorDefinition, type IndicatorStatus, type LogframeNode } from '@/lib/calculatedIndicators';

const db = supabase as any;
const READERS = ['indicator', 'indicators', 'indicator-values', 'indicator-versions', 'results-preview', 'logframe-status', 'explore'];

export function useCalculatedIndicator(indicatorId: string) {
  const qc = useQueryClient();
  const refresh = () => READERS.forEach(key => qc.invalidateQueries({ queryKey: [key] }));
  const saveDefinition = useMutation({
    mutationFn: async (v: { definition: IndicatorDefinition; reason?: string }) => {
      const { data, error } = await db.rpc('save_indicator_definition', { _indicator: indicatorId, _definition: toServerDefinition(v.definition), _reason: v.reason?.trim() || null });
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: () => { refresh(); toast({ title: 'Calculation saved', description: 'Values are now computed from your data.' }); },
    onError: (e: Error) => toast({ title: 'Calculation not saved', description: e.message, variant: 'destructive' }),
  });
  const computePeriod = useMutation({
    mutationFn: async (v: { start: string; end: string }) => {
      const { data, error } = await db.rpc('record_calculated_period', { _indicator: indicatorId, _start: v.start, _end: v.end });
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: () => { refresh(); toast({ title: 'Draft value computed', description: 'It stays a draft until the period is approved.' }); },
    onError: (e: Error) => toast({ title: 'Could not compute this period', description: e.message, variant: 'destructive' }),
  });
  return { saveDefinition, computePeriod };
}

/** Latest status of every indicator linked to a programme's logframe, for the roll-up. */
export function useLogframeIndicatorStatus(programId: string, entries: LogframeNode[]) {
  const entryIds = entries.map(e => e.id);
  const arrayIds = Array.from(new Set(entries.flatMap(e => e.indicator_ids ?? [])));
  return useQuery({
    queryKey: ['logframe-status', programId, entryIds, arrayIds], enabled: entryIds.length > 0, staleTime: 60_000,
    queryFn: async (): Promise<{ statusByIndicator: Record<string, IndicatorStatus>; indicatorEntry: Record<string, string | null>; names: Record<string, string> }> => {
      const linked = await db.from('indicators').select('id, name, logframe_entry_id, target_value, trend_direction, formula_config').in('logframe_entry_id', entryIds).is('deleted_at', null);
      if (linked.error) throw new Error(linked.error.message);
      let rows = linked.data ?? [];
      const missing = arrayIds.filter(id => !rows.some((r: any) => r.id === id));
      if (missing.length) {
        const extra = await db.from('indicators').select('id, name, logframe_entry_id, target_value, trend_direction, formula_config').in('id', missing).is('deleted_at', null);
        if (extra.error) throw new Error(extra.error.message);
        rows = [...rows, ...(extra.data ?? [])];
      }
      const statusByIndicator: Record<string, IndicatorStatus> = {}; const indicatorEntry: Record<string, string | null> = {}; const names: Record<string, string> = {};
      if (!rows.length) return { statusByIndicator, indicatorEntry, names };
      const values = await db.from('indicator_values').select('indicator_id, actual_value, denominator, period_end, computed_at, created_at')
        .in('indicator_id', rows.map((r: any) => r.id)).is('dimension_key', null).is('disaggregation_category_id', null).order('period_end', { ascending: false }).order('created_at', { ascending: false });
      if (values.error) throw new Error(values.error.message);
      rows.forEach((r: any) => {
        const latest = (values.data ?? []).find((v: any) => v.indicator_id === r.id);
        const def = readDefinition(r.formula_config);
        const percent = achievementPercentage(latest?.actual_value == null ? null : Number(latest.actual_value), r.target_value == null ? null : Number(r.target_value), r.trend_direction, latest?.denominator == null ? 1 : Number(latest.denominator));
        statusByIndicator[r.id] = statusFromAchievement(percent, def?.on_track, def?.at_risk);
        indicatorEntry[r.id] = r.logframe_entry_id ?? null; names[r.id] = r.name;
      });
      return { statusByIndicator, indicatorEntry, names };
    },
  });
}
