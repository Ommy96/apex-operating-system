// Creates a donor team invitation through the permission-checked RPC (caller's
// own session) and sends it through deliver(). The email names only the NGO
// and the donor organisation — never a child.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { deliver } from "../_shared/delivery.ts";

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization") || "";
    if (!auth.startsWith("Bearer ")) return json({ error: "Sign in required" });
    const url = Deno.env.get("SUPABASE_URL")!;
    const caller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: u, error: uErr } = await caller.auth.getUser();
    if (uErr || !u.user) return json({ error: "Sign in required" });
    const { donor_account_id, email, role } = await req.json().catch(() => ({}));
    const { data: invite, error } = await caller.rpc("invite_donor_member", { _account: donor_account_id, _email: email, _role: role });
    if (error) return json({ error: error.message });
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: account, error: aErr } = await admin.from("donor_accounts").select("donor_name, organization_id, organizations(name)").eq("id", invite.donor_account_id).single();
    if (aErr) return json({ error: aErr.message });
    const ngo = (account as any).organizations?.name || "the organisation";
    const origin = req.headers.get("origin") || "https://apexos-dms.lovable.app";
    const link = `${origin}/donor/accept?token=${invite.token}`;
    const subject = `${ngo}: join the ${account.donor_name} donor portal`;
    const text = `You have been invited by ${ngo} to join the ${account.donor_name} donor portal as ${invite.role}. Sign in with ${invite.email} to accept: ${link}\nThis link expires on ${new Date(invite.expires_at).toUTCString()} and works once.`;
    const html = `<p>You have been invited by <strong>${esc(ngo)}</strong> to join the <strong>${esc(account.donor_name)}</strong> donor portal as ${esc(invite.role)}.</p><p><a href="${link}">Accept invitation</a></p><p>Sign in with ${esc(invite.email)}. The link expires on ${esc(new Date(invite.expires_at).toUTCString())} and works once.</p>`;
    const result = await deliver(admin, { organizationId: account.organization_id, channel: "email", source: "donor_team_invite", idempotencyKey: `donor-invite:${invite.id}`, to: invite.email, subject, html, text, fromName: ngo, transactional: true, createdBy: u.user.id });
    return json({ ok: result.status === "sent", status: result.status, error: result.error ?? null, invitation_id: invite.id });
  } catch (e) { return json({ error: (e as Error).message }); }
});
