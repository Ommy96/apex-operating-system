import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useOrganization } from '@/hooks/useOrganization';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { ensureWritten } from '@/lib/settingsWrite';
import { DISTRIBUTION_STATUS, validDistributionQuantity, distributionScope } from '@/lib/distributions';
import { useRealtimeSubscription } from '@/hooks/useRealtimeSubscription';

export function useDistributions(batchId: string | null) {
  const { currentOrganization } = useOrganization();
  const { user } = useAuth();
  const orgId = currentOrganization?.organization_id;
  const qc = useQueryClient();
  const refresh = () => {
    for (const key of ['distributions', 'distribution-batches', 'beneficiary-needs', 'sponsorship-coverage', 'donor-portal']) qc.invalidateQueries({queryKey:[key]});
  };
  useRealtimeSubscription([
    { table:'distributions', orgId, enabled:!!orgId, queryKeys:[['distributions']] },
    { table:'distribution_batches', orgId, enabled:!!orgId, queryKeys:[['distribution-batches']] },
  ]);
  const batches = useQuery({
    queryKey:['distribution-batches',orgId], enabled:!!orgId,
    queryFn:async () => {
      const { data,error } = await supabase.from('distribution_batches').select('*').eq('organization_id',orgId!).is('deleted_at',null).order('planned_date',{ascending:false});
      if(error) throw error;
      return data ?? [];
    },
  });
  const rows = useQuery({
    queryKey:['distributions',orgId,batchId], enabled:!!orgId,
    queryFn:async () => {
      const all: any[] = [];
      for(let offset=0;;offset+=500) {
        let q=supabase.from('distributions').select('*, beneficiaries(id, display_name, first_name, last_name), households(id, household_name)').eq('organization_id',orgId!).is('deleted_at',null).order('distribution_date',{ascending:false}).order('id').range(offset,offset+499);
        if(batchId) q=q.eq('batch_id',batchId);
        const {data,error}=await q;
        if(error) throw error;
        all.push(...(data ?? []));
        if((data ?? []).length<500) break;
      }
      return all;
    },
  });
  const createBatch = useMutation({
    mutationFn:async (input:{name:string;planned_date:string;notes:string;program_id:string|null;project_id:string|null}) => {
      if(!orgId || !user) throw new Error('Please sign in and choose an organisation.');
      const {data,error}=await supabase.from('distribution_batches').insert({...input,organization_id:orgId,created_by:user.id}).select('id');
      return ensureWritten({data,error},'Distribution batch')[0];
    }, onSuccess:() => {refresh();toast.success('Distribution batch created');},onError:(e:Error)=>toast.error(e.message),
  });
  const create = useMutation({
    mutationFn:async (input:{beneficiary_id:string;item_description:string;quantity:number;unit:string;distribution_date:string;distribution_type:string;need_type_id:string|null;notes:string;program_id:string|null;project_id:string|null}) => {
      if(!orgId || !user) throw new Error('Please sign in and choose an organisation.');
      if(!validDistributionQuantity(input.quantity)) throw new Error('Quantity must be greater than zero.');
      const selectedBatch = batchId ? batches.data?.find(batch=>batch.id===batchId) : null;
      if (batchId && !selectedBatch) throw new Error('The selected batch is not available. Refresh or choose another batch.');
      const scope = distributionScope(input, selectedBatch);
      const {data,error}=await supabase.from('distributions').insert({...input,...scope,batch_id:batchId,organization_id:orgId,created_by:user.id,status:DISTRIBUTION_STATUS.PLANNED}).select('id');
      return ensureWritten({data,error},'Distribution')[0];
    },onSuccess:()=>{refresh();toast.success('Distribution planned');},onError:(e:Error)=>toast.error(e.message),
  });
  const updateStatus = useMutation({
    mutationFn:async (input:{id:string;status:string}) => {
      if(!orgId || !user) throw new Error('Please sign in and choose an organisation.');
      const {data,error}=await supabase.from('distributions').update({status:input.status,distributed_by:user.id,updated_by:user.id}).eq('id',input.id).eq('organization_id',orgId).is('deleted_at',null).select('id');
      ensureWritten({data,error},'Distribution status');
    },onSuccess:()=>{refresh();toast.success('Distribution status updated');},onError:(e:Error)=>toast.error(e.message),
  });
  return {batches,rows,createBatch,create,updateStatus,orgId};
}
