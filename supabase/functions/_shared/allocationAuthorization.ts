import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

export const ALLOCATION_MODE = {
  DONATION: 'allocate_donation', EXIT: 'exit_beneficiary', TOP_UP: 'top_up_project',
} as const;

export async function assertRecordOrg(client: SupabaseClient, table: string, id: string, org: string) {
  const { data, error } = await client.from(table).select('organization_id').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data || data.organization_id !== org) throw new Error('Linked records must belong to the same organisation');
}

export async function authorizeAllocation(client: SupabaseClient, actor: string | null, server: boolean, body: Record<string, unknown>) {
  if (!server && !actor) throw new Error('authentication required');
  const mode = String(body.mode || '').toLowerCase();
  let table: string;
  let id: unknown;
  if (mode === ALLOCATION_MODE.DONATION.toLowerCase()) { table = 'donations'; id = body.donationId; }
  else if (mode === ALLOCATION_MODE.EXIT.toLowerCase()) { table = 'beneficiaries'; id = body.beneficiaryId; }
  else if (mode === ALLOCATION_MODE.TOP_UP.toLowerCase()) { table = 'donor_pools'; id = body.sourcePoolId; }
  else throw new Error('Unknown allocation mode');
  if (typeof id !== 'string' || !id) throw new Error('Source record required');
  const { data: source, error } = await client.from(table).select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!source?.organization_id) throw new Error('Source record not found');
  const org = source.organization_id as string;
  if (!server && actor) {
    const { data: member, error: memberError } = await client.rpc('user_belongs_to_org', { _user_id: actor, _org_id: org });
    if (memberError) throw memberError;
    const { data: admin, error: adminError } = await client.rpc('has_role', { _user_id: actor, _role: 'admin' });
    if (adminError) throw adminError;
    if (!member && !admin) throw new Error('not a member of this organisation');
  }
  if (mode === ALLOCATION_MODE.DONATION.toLowerCase()) {
    if (source.donor_account_id) await assertRecordOrg(client, 'donor_accounts', source.donor_account_id, org);
    if (source.donation_intent_id) {
      const { data: intent, error: intentError } = await client.from('donation_intents').select('*').eq('id', source.donation_intent_id).maybeSingle();
      if (intentError) throw intentError;
      if (!intent || intent.organization_id !== org) throw new Error('Donation intent belongs to another organisation');
      for (const [field, targetTable] of [['target_beneficiary_id', 'beneficiaries'], ['target_project_id', 'projects'], ['target_program_id', 'programs']]) {
        if (intent[field]) await assertRecordOrg(client, targetTable, intent[field], org);
      }
    }
  } else {
    if (typeof body.projectId !== 'string') throw new Error('Project required');
    await assertRecordOrg(client, 'projects', body.projectId, org);
    if (body.redirectBeneficiaryId) await assertRecordOrg(client, 'beneficiaries', String(body.redirectBeneficiaryId), org);
  }
  return org;
}