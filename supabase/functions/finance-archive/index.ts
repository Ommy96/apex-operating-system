import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { zipSync, strToU8 } from 'npm:fflate@0.8.2';
import { archiveCsv, type ArchiveFile } from './archive.ts';

const requestSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('prepare'), organization_id: z.string().uuid() }).strict(),
  z.object({ action: z.literal('record_download'), organization_id: z.string().uuid(), archive_id: z.string().uuid() }).strict(),
]);
const respond = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const authorization = req.headers.get('Authorization');
    if (!authorization) return respond({ error: 'Please sign in again.' });
    const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: authorization } } });
    const { data: auth, error: authError } = await client.auth.getUser();
    if (authError || !auth.user) return respond({ error: 'Please sign in again.' });
    const parsed = requestSchema.safeParse(await req.json());
    if (!parsed.success) return respond({ error: 'Invalid archive request.', fields: parsed.error.flatten() }, 400);
    const input = parsed.data;
    // Caller-scoped RPC verifies exact organisation membership AND owner role.
    // No service-role client or client-controlled user ID is used.
    if (input.action === 'record_download') {
      const { data, error } = await client.rpc('record_finance_archive_download', { _org: input.organization_id, _archive: input.archive_id });
      if (error) return respond({ error: error.message });
      return respond({ success: true, audit_id: data });
    }
    const { data, error } = await client.rpc('prepare_finance_archive', { _org: input.organization_id });
    if (error) return respond({ error: error.message });
    const result = data as { archive_id: string; files: ArchiveFile[] };
    const entries: Record<string, Uint8Array> = {};
    for (const file of result.files) entries[file.name] = strToU8(archiveCsv(file));
    const counts = result.files.map(({ name, row_count, scope_note }) => ({ name, row_count, scope_note }));
    entries['manifest.json'] = strToU8(JSON.stringify({ organization_id: input.organization_id, archive_id: result.archive_id, generated_at: new Date().toISOString(), files: counts }, null, 2));
    const zip = zipSync(entries, { level: 6 });
    let binary = '';
    for (let offset = 0; offset < zip.length; offset += 8192) binary += String.fromCharCode(...zip.subarray(offset, offset + 8192));
    return respond({ archive_id: result.archive_id, files: counts, zip_base64: btoa(binary) });
  } catch (error) {
    return respond({ error: error instanceof Error ? error.message : 'The archive could not be prepared.' });
  }
});