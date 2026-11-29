import { assertEquals, assertRejects } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { authorizeAllocation } from '../_shared/allocationAuthorization.ts';

function client(records: Record<string, Record<string, unknown>>, member = true) {
  return {
    from(table: string) {
      let id = '';
      const query = { select: () => query, eq: (_field: string, value: string) => { id = value; return query; },
        maybeSingle: async () => ({ data: records[`${table}:${id}`] || null, error: null }) };
      return query;
    },
    rpc: async (name: string) => ({ data: name === 'user_belongs_to_org' ? member : false, error: null }),
  } as unknown as SupabaseClient;
}

Deno.test('anonymous direct allocation is refused before reading records', async () => {
  await assertRejects(() => authorizeAllocation(client({}), null, false, { mode: 'allocate_donation', donationId: 'h2ho' }), Error, 'authentication required');
});
Deno.test('Umazi member cannot allocate an H2HO donation', async () => {
  await assertRejects(() => authorizeAllocation(client({ 'donations:h2ho': { organization_id: 'H2HO' } }, false), 'umazi-member', false,
    { mode: 'allocate_donation', donationId: 'h2ho' }), Error, 'not a member of this organisation');
});
Deno.test('even server calls reject a donation intent from another organisation', async () => {
  await assertRejects(() => authorizeAllocation(client({ 'donations:one': { organization_id: 'Umazi', donation_intent_id: 'intent' },
    'donation_intents:intent': { organization_id: 'H2HO' } }), null, true, { mode: 'allocate_donation', donationId: 'one' }), Error, 'Donation intent belongs to another organisation');
});
for (const [field, table] of [['target_beneficiary_id', 'beneficiaries'], ['target_project_id', 'projects'], ['target_program_id', 'programs']]) {
  Deno.test(`cross-organisation ${field} is refused`, async () => {
    await assertRejects(() => authorizeAllocation(client({ 'donations:one': { organization_id: 'Umazi', donation_intent_id: 'intent' },
      'donation_intents:intent': { organization_id: 'Umazi', [field]: 'foreign' }, [`${table}:foreign`]: { organization_id: 'H2HO' } }),
      'umazi-member', false, { mode: 'allocate_donation', donationId: 'one' }), Error, 'Linked records must belong to the same organisation');
  });
}
Deno.test('pool top-up refuses a foreign project', async () => {
  await assertRejects(() => authorizeAllocation(client({ 'donor_pools:pool': { organization_id: 'Umazi' }, 'projects:foreign': { organization_id: 'H2HO' } }),
    'umazi-member', false, { mode: 'top_up_project', sourcePoolId: 'pool', projectId: 'foreign' }), Error, 'Linked records must belong to the same organisation');
});
Deno.test('same-organisation donation is authorized', async () => {
  assertEquals(await authorizeAllocation(client({ 'donations:one': { organization_id: 'Umazi' } }), 'umazi-member', false,
    { mode: 'allocate_donation', donationId: 'one' }), 'Umazi');
});