import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useOrganization } from '@/hooks/useOrganization';
import { useMyDataScope } from '@/hooks/useMyDataScope';
import { toast } from '@/hooks/use-toast';
import { beneficiaryFacts, type BeneficiaryFact } from '@/lib/adminDashboard';

/** Stable pagination avoids the Data API's 1,000-row cap; the caller's RLS is always retained. */
export async function dashboardPages<T>(query: any): Promise<T[]> {
  const rows: T[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await query.order('id').range(offset, offset + 999);
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < 1000) return rows;
  }
}
export function useBeneficiaryCounts(enabled = true) {
  const { currentOrganization } = useOrganization();
  const { user } = useAuth();
  const scope = useMyDataScope();
  const orgId = currentOrganization?.organization_id;
  return useQuery({
    queryKey: ['dashboard-beneficiary-facts', orgId, user?.id, scope.data],
    enabled: !!orgId && !!scope.data && enabled,
    staleTime: 30_000,
    queryFn: async () => {
      if (!orgId) throw new Error('Select an organisation first.');
      try {
        const rows = await dashboardPages<BeneficiaryFact>(supabase.from('beneficiaries')
          .select('id,status,date_of_birth,gender,county,created_at').eq('organization_id', orgId).is('deleted_at', null));
        return beneficiaryFacts(rows);
      } catch (error) {
        toast({ title: 'Could not load beneficiary figures', description: error instanceof Error ? error.message : String((error as any)?.message ?? error), variant: 'destructive' });
        throw error;
      }
    },
  });
}
