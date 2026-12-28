import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useOrganization } from '@/hooks/useOrganization';
import { ensureWritten } from '@/lib/settingsWrite';
import { PLACEMENT, toServerSpec, type DashboardFilters, type ExploreDataset, type ExploreResult, type ExploreSpec, type Placement, type ShareLevel } from '@/lib/explore';

// The new tables and functions are reached through an untyped handle, like the other analytics hooks.
const db = supabase as any;
const KEY = 'explore';

function useOrgId() { return useOrganization().currentOrganization?.organization_id as string | undefined; }

export function useExploreCatalogue() {
  const orgId = useOrgId();
  const userId = useAuth().user?.id;
  return useQuery({
    queryKey: [KEY, orgId, 'catalogue', userId], enabled: !!orgId, staleTime: 60_000,
    queryFn: async (): Promise<ExploreDataset[]> => {
      const { data, error } = await db.rpc('explore_catalogue', { _org: orgId });
      if (error) throw new Error(error.message);
      return (data ?? []) as ExploreDataset[];
    },
  });
}

export function useExploreProfile(dataset: string | undefined, enabled: boolean) {
  const orgId = useOrgId();
  const userId = useAuth().user?.id;
  return useQuery({
    queryKey: [KEY, orgId, 'profile', dataset, userId], enabled: !!orgId && !!dataset && enabled, staleTime: 60_000,
    queryFn: async (): Promise<{ rows: number; filled: Record<string, number> }> => {
      const { data, error } = await db.rpc('explore_dataset_profile', { _org: orgId, _dataset: dataset });
      if (error) throw new Error(error.message);
      return data;
    },
  });
}

export function useExploreFieldValues(dataset: string | undefined, field: string | undefined, enabled = true) {
  const orgId = useOrgId();
  const userId = useAuth().user?.id;
  return useQuery({
    queryKey: [KEY, orgId, 'values', dataset, field, userId], enabled: !!orgId && !!dataset && !!field && enabled, staleTime: 60_000,
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await db.rpc('explore_field_values', { _org: orgId, _dataset: dataset, _field: field });
      if (error) throw new Error(error.message);
      return (data ?? []) as string[];
    },
  });
}

/** Every Explore question goes through the one server entry point. */
export async function runExplore(orgId: string, spec: ExploreSpec): Promise<ExploreResult> {
  const { data, error } = await supabase.functions.invoke('explore-query', { body: { organization_id: orgId, ...toServerSpec(spec) } });
  if (error) throw new Error(error.message);
  if (data?.error) throw new Error(data.message ?? 'This question could not be answered.');
  return data as ExploreResult;
}
export function useExploreQuery(spec: ExploreSpec | null, enabled: boolean) {
  const orgId = useOrgId();
  const userId = useAuth().user?.id;
  return useQuery({
    queryKey: [KEY, orgId, 'run', spec ? toServerSpec(spec) : null, userId], enabled: !!orgId && !!spec && enabled, staleTime: 30_000, retry: false,
    queryFn: () => runExplore(orgId!, spec!),
  });
}

export function useExplorePrograms() {
  const orgId = useOrgId();
  const userId = useAuth().user?.id;
  return useQuery({
    queryKey: [KEY, orgId, 'programmes', userId], enabled: !!orgId, staleTime: 300_000,
    queryFn: async (): Promise<{ id: string; name: string }[]> => {
      const { data, error } = await supabase.from('programs').select('id, name').eq('organization_id', orgId!).is('deleted_at', null).order('name');
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
}

export interface ExploreView { id: string; name: string; description: string | null; params: ExploreSpec; shared_with: ShareLevel; user_id: string; created_at: string }

export function useExploreViews() {
  const orgId = useOrgId();
  const { user } = useAuth();
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: [KEY, orgId, 'views'] });

  const list = useQuery({
    queryKey: [KEY, orgId, 'views', user?.id], enabled: !!orgId && !!user, staleTime: 30_000,
    queryFn: async (): Promise<ExploreView[]> => {
      const { data, error } = await db.from('analytics_saved_views').select('id, name, description, params, shared_with, user_id, created_at')
        .eq('organization_id', orgId).eq('kind', 'explore').is('deleted_at', null).order('name');
      if (error) throw new Error(error.message);
      return (data ?? []) as ExploreView[];
    },
  });

  const save = useMutation({
    mutationFn: async (v: { id?: string; name: string; description?: string | null; shared_with: ShareLevel; spec: ExploreSpec }): Promise<string> => {
      if (!orgId || !user) throw new Error('Please sign in again.');
      const row = { name: v.name.trim(), description: v.description?.trim() || null, shared_with: v.shared_with, params: v.spec, updated_by: user.id };
      if (v.id) {
        const res = await db.from('analytics_saved_views').update(row).eq('id', v.id).select('id');
        if (res.error) throw new Error(res.error.message);
        if (!res.data?.length) throw new Error('Only the person who created this view can change it.');
        return v.id;
      }
      const { data, error } = await db.from('analytics_saved_views').insert({ ...row, kind: 'explore', user_id: user.id, organization_id: orgId }).select('id').single();
      if (error) throw new Error(error.message);
      return data.id as string;
    },
    onSuccess: invalidate,
  });

  const share = useMutation({
    mutationFn: async (v: { id: string; shared_with: ShareLevel }) => {
      const res = await db.from('analytics_saved_views').update({ shared_with: v.shared_with, updated_by: user?.id }).eq('id', v.id).select('id');
      if (res.error) throw new Error(res.error.message);
      if (!res.data?.length) throw new Error('Only the person who created this view can change who sees it.');
    },
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const res = await db.from('analytics_saved_views').update({ deleted_at: new Date().toISOString(), updated_by: user?.id }).eq('id', id).select('id');
      if (res.error) throw new Error(res.error.message);
      if (!res.data?.length) throw new Error('Only the person who created this view can delete it.');
    },
    onSuccess: () => { invalidate(); qc.invalidateQueries({ queryKey: [KEY, orgId, 'tiles'] }); },
  });

  return { views: list.data ?? [], isLoading: list.isLoading, isError: list.isError, error: list.error as Error | null, refetch: list.refetch, save, share, remove, userId: user?.id };
}

export interface ExploreDashboard { id: string; name: string; description: string | null; shared_with: ShareLevel; placement: Placement; program_id: string | null; filters: DashboardFilters; user_id: string; updated_at: string }
export interface ExploreTileRow { id: string; dashboard_id: string; view_id: string; position: number }

export function useExploreDashboards() {
  const orgId = useOrgId();
  const { user } = useAuth();
  const qc = useQueryClient();
  const invalidate = () => { qc.invalidateQueries({ queryKey: [KEY, orgId, 'dashboards'] }); qc.invalidateQueries({ queryKey: [KEY, orgId, 'tiles'] }); };

  const list = useQuery({
    queryKey: [KEY, orgId, 'dashboards', user?.id], enabled: !!orgId && !!user, staleTime: 30_000,
    queryFn: async (): Promise<ExploreDashboard[]> => {
      const { data, error } = await db.from('explore_dashboards').select('id, name, description, shared_with, placement, program_id, filters, user_id, updated_at')
        .eq('organization_id', orgId).is('deleted_at', null).order('name');
      if (error) throw new Error(error.message);
      return (data ?? []) as ExploreDashboard[];
    },
  });

  const create = useMutation({
    mutationFn: async (v: { name: string; description?: string | null; shared_with?: ShareLevel; placement?: Placement; program_id?: string | null }): Promise<string> => {
      if (!orgId || !user) throw new Error('Please sign in again.');
      const { data, error } = await db.from('explore_dashboards').insert({ organization_id: orgId, user_id: user.id, name: v.name.trim(), description: v.description?.trim() || null,
        shared_with: v.shared_with ?? 'me', placement: v.placement ?? PLACEMENT.custom, program_id: v.program_id ?? null }).select('id').single();
      if (error) throw new Error(error.code === '42501' ? "Your role can't create this dashboard." : error.message);
      return data.id as string;
    },
    onSuccess: invalidate,
  });

  const update = useMutation({
    mutationFn: async (v: { id: string; patch: Partial<Pick<ExploreDashboard, 'name' | 'description' | 'shared_with' | 'filters'>> }) => {
      const res = await db.from('explore_dashboards').update({ ...v.patch, updated_by: user?.id }).eq('id', v.id).select('id');
      ensureWritten(res, 'This dashboard');
    },
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const res = await db.from('explore_dashboards').update({ deleted_at: new Date().toISOString(), updated_by: user?.id }).eq('id', id).select('id');
      if (res.error) throw new Error(res.error.message);
      if (!res.data?.length) throw new Error("Your role can't delete this dashboard.");
    },
    onSuccess: invalidate,
  });

  /** Find the admin or programme dashboard, creating it the first time something is pinned there. */
  const ensurePlacement = async (placement: Placement, programId: string | null, name: string): Promise<string> => {
    if (!orgId) throw new Error('Please sign in again.');
    let q = db.from('explore_dashboards').select('id').eq('organization_id', orgId).eq('placement', placement).is('deleted_at', null);
    if (programId) q = q.eq('program_id', programId);
    const { data, error } = await q.limit(1);
    if (error) throw new Error(error.message);
    if (data?.length) return data[0].id as string;
    return create.mutateAsync({ name, placement, program_id: programId, shared_with: 'organisation' });
  };

  const pin = useMutation({
    mutationFn: async (v: { dashboardId: string; viewId: string }) => {
      if (!orgId || !user) throw new Error('Please sign in again.');
      const { data: last, error: lastError } = await db.from('explore_dashboard_tiles').select('position').eq('dashboard_id', v.dashboardId).order('position', { ascending: false }).limit(1);
      if (lastError) throw new Error(lastError.message);
      const { error } = await db.from('explore_dashboard_tiles').insert({ organization_id: orgId, dashboard_id: v.dashboardId, view_id: v.viewId, created_by: user.id, position: (last?.[0]?.position ?? -1) + 1 });
      if (error) throw new Error(error.code === '23505' ? 'This view is already on that dashboard.' : error.code === '42501' ? "Your role can't pin to that dashboard." : error.message);
    },
    onSuccess: invalidate,
  });

  const unpin = useMutation({
    mutationFn: async (tileId: string) => {
      const res = await db.from('explore_dashboard_tiles').update({ deleted_at: new Date().toISOString(), updated_by: user?.id }).eq('id', tileId).select('id');
      if (res.error) throw new Error(res.error.message);
      if (!res.data?.length) throw new Error("Your role can't change this dashboard.");
    },
    onSuccess: invalidate,
  });

  return { dashboards: list.data ?? [], isLoading: list.isLoading, isError: list.isError, error: list.error as Error | null, refetch: list.refetch, create, update, remove, pin, unpin, ensurePlacement, userId: user?.id };
}

export function useDashboardTiles(dashboardId: string | undefined) {
  const orgId = useOrgId();
  const userId = useAuth().user?.id;
  return useQuery({
    queryKey: [KEY, orgId, 'tiles', dashboardId, userId], enabled: !!orgId && !!dashboardId, staleTime: 30_000,
    queryFn: async (): Promise<ExploreTileRow[]> => {
      const { data, error } = await db.from('explore_dashboard_tiles').select('id, dashboard_id, view_id, position').eq('dashboard_id', dashboardId).is('deleted_at', null).order('position');
      if (error) throw new Error(error.message);
      return (data ?? []) as ExploreTileRow[];
    },
  });
}
