// The single entry point for Explore. It never builds SQL: it validates the request shape,
// then calls the allow-listed database function AS THE CALLER, so row-level security and
// staff scope decide what is counted. Small cells are hidden again here with the shared helpers.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { ExploreRequest } from './schema.ts';
import { protectResult, type RawResult } from './protect.ts';

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? '';
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? '';

// Handled errors return 200 with a message so the app can show it (project convention).
const reply = (body: unknown) => new Response(JSON.stringify(body), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return reply({ error: 'unauthenticated', message: 'Please sign in again.' });
    const supa = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { global: { headers: { Authorization: authHeader } } });
    const { data: userData, error: userErr } = await supa.auth.getUser();
    if (userErr || !userData?.user) return reply({ error: 'unauthenticated', message: 'Please sign in again.' });

    let json: unknown;
    try { json = await req.json(); } catch { return reply({ error: 'invalid', message: 'The question could not be read.' }); }
    const parsed = ExploreRequest.safeParse(json);
    if (!parsed.success) return reply({ error: 'invalid', message: 'That question is not valid.', fields: parsed.error.flatten().fieldErrors });

    const { organization_id, ...spec } = parsed.data;
    const { data, error } = await supa.rpc('explore_run', { _org: organization_id, _spec: spec });
    if (error) {
      if (error.code === '42501') return reply({ error: 'forbidden', message: "You don't have access to this data." });
      if (error.code === '22023') return reply({ error: 'invalid', message: error.message });
      console.error('explore_run failed', error.code, error.message);
      return reply({ error: 'failed', message: 'This question could not be answered. Try a simpler breakdown.' });
    }
    return reply(protectResult(data as RawResult, spec.minimum_cell_size));
  } catch (e) {
    console.error('explore-query', e);
    return reply({ error: 'failed', message: 'Something went wrong answering this question.' });
  }
});
