// Allocation Engine — eagerly allocates donations to beneficiaries / pools
// and handles beneficiary exits (redirect or hold). Never refunds.
//
// POST body:
//   { mode: "allocate_donation", donationId: uuid }
//   { mode: "exit_beneficiary", beneficiaryId, projectId,
//     resolution: "redirect" | "hold", redirectBeneficiaryId?, reason }

import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { ALLOCATION_MODE, authorizeAllocation } from '../_shared/allocationAuthorization.ts';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    // Always 200 per project convention so the UI can surface error messages cleanly.
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json", "x-actual-status": String(status) },
  });

// --- FX helpers ---------------------------------------------------------
async function getFxRate(
  supabase: SupabaseClient,
  from: string,
  to: string,
): Promise<{ rate: number; at: string }> {
  const f = (from || "").toUpperCase();
  const t = (to || "KES").toUpperCase();
  if (f === t) return { rate: 1, at: new Date().toISOString() };

  // Try direct
  const { data: direct, error: directError } = await supabase
    .from("currency_rates")
    .select("rate, fetched_at")
    .eq("base_currency", f)
    .eq("target_currency", t)
    .maybeSingle();
  if (directError) throw new Error(`Database read failed: ${directError.message}`);
  if (direct?.rate) return { rate: Number(direct.rate), at: direct.fetched_at ?? new Date().toISOString() };

  // Try inverse
  const { data: inverse, error: inverseError } = await supabase
    .from("currency_rates")
    .select("rate, fetched_at")
    .eq("base_currency", t)
    .eq("target_currency", f)
    .maybeSingle();
  if (inverseError) throw new Error(`Database read failed: ${inverseError.message}`);
  if (inverse?.rate && Number(inverse.rate) > 0) {
    return { rate: 1 / Number(inverse.rate), at: inverse.fetched_at ?? new Date().toISOString() };
  }

  // Last resort: trigger a refresh, then retry once
  try {
    await supabase.functions.invoke("fetch-exchange-rates");
    const { data: retry, error: retryError } = await supabase
      .from("currency_rates")
      .select("rate, fetched_at")
      .eq("base_currency", f)
      .eq("target_currency", t)
      .maybeSingle();
    if (retryError) throw new Error(`Database read failed: ${retryError.message}`);
    if (retry?.rate) return { rate: Number(retry.rate), at: retry.fetched_at ?? new Date().toISOString() };
  } catch (_) { /* ignore */ }

  // Hard fallback: 1:1 to avoid blocking the ledger; flagged via rate=1
  console.warn(`FX rate not found ${f}->${t}, defaulting to 1`);
  return { rate: 1, at: new Date().toISOString() };
}

async function getBaseCurrency(supabase: SupabaseClient, orgId: string): Promise<string> {
  const { data, error: queryError } = await supabase
    .from("organizations")
    .select("settings")
    .eq("id", orgId)
    .maybeSingle();
  if (queryError) throw new Error(`Database read failed: ${queryError.message}`);
  const s = (data?.settings ?? {}) as Record<string, unknown>;
  return ((s.base_currency as string) || "KES").toUpperCase();
}

// --- Pool upsert --------------------------------------------------------
async function upsertPool(
  supabase: SupabaseClient,
  args: {
    organization_id: string;
    donor_account_id: string;
    scope: "direct_beneficiary" | "project_pool" | "program_unrestricted";
    scope_beneficiary_id: string | null;
    scope_project_id: string | null;
    scope_program_id: string | null;
    currency: string;
    add_native: number;
    add_base: number;
    fx_rate: number;
    fx_at: string;
    restriction: "restricted" | "unrestricted" | "time_restricted";
  },
) {
  // Find existing
  const q = supabase
    .from("donor_pools")
    .select("id, balance_native, balance_base")
    .eq("organization_id", args.organization_id)
    .eq("donor_account_id", args.donor_account_id)
    .eq("scope", args.scope)
    .eq("currency", args.currency);
  const withNull = (col: string, v: string | null) => v === null ? q.is(col, null) : q.eq(col, v);
  withNull("scope_beneficiary_id", args.scope_beneficiary_id);
  withNull("scope_project_id", args.scope_project_id);
  withNull("scope_program_id", args.scope_program_id);
  const { data: existing, error: existingError } = await q.maybeSingle();
  if (existingError) throw new Error(`Database read failed: ${existingError.message}`);

  if (existing) {
    const newNative = Number(existing.balance_native) + args.add_native;
    const newBase = Number(existing.balance_base) + args.add_base;
    const { data: upd, error } = await supabase
      .from("donor_pools")
      .update({
        balance_native: newNative,
        balance_base: newBase,
        last_fx_rate: args.fx_rate,
        last_fx_at: args.fx_at,
        restriction: args.restriction,
      })
      .eq("id", existing.id)
      .select("id, balance_native, balance_base")
      .single();
    if (error) throw error;
    return upd;
  }

  const { data: ins, error } = await supabase
    .from("donor_pools")
    .insert({
      organization_id: args.organization_id,
      donor_account_id: args.donor_account_id,
      scope: args.scope,
      scope_beneficiary_id: args.scope_beneficiary_id,
      scope_project_id: args.scope_project_id,
      scope_program_id: args.scope_program_id,
      currency: args.currency,
      balance_native: args.add_native,
      balance_base: args.add_base,
      last_fx_rate: args.fx_rate,
      last_fx_at: args.fx_at,
      restriction: args.restriction,
    })
    .select("id, balance_native, balance_base")
    .single();
  if (error) throw error;
  return ins;
}

async function decrementPool(
  supabase: SupabaseClient,
  poolId: string,
  native: number,
  base: number,
) {
  const { data: cur, error: curError } = await supabase
    .from("donor_pools")
    .select("balance_native, balance_base")
    .eq("id", poolId)
    .single();
  if (curError) throw new Error(`Database read failed: ${curError.message}`);
  if (!cur) return;
  const { error } = await supabase
    .from("donor_pools")
    .update({
      balance_native: Number(cur.balance_native) - native,
      balance_base: Number(cur.balance_base) - base,
    })
    .eq("id", poolId);
  if (error) throw error;
}

// --- ALLOCATE DONATION --------------------------------------------------
// Itemise a beneficiary allocation into per-need line items, based on the
// active sponsorship package attached to the beneficiary_donors record.
// Also updates beneficiary_needs status (met / partially_met).
async function itemiseByPackage(
  supabase: SupabaseClient,
  args: {
    organization_id: string;
    allocation_id: string;
    beneficiary_id: string;
    donor_account_id: string;
    amount_native: number;
    amount_base: number;
    native_currency: string;
    base_currency: string;
  },
) {
  // 1) Locate the sponsorship (beneficiary_donors) with a package.
  //    donor_account_id link is not on beneficiary_donors, so we match by
  //    beneficiary_id and prefer records with a package attached.
  const { data: sponsorships, error: sponsorshipsError } = await supabase
    .from("beneficiary_donors")
    .select("id, sponsorship_package_id, created_at")
    .eq("organization_id", args.organization_id)
    .eq("beneficiary_id", args.beneficiary_id)
    .not("sponsorship_package_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(1);
  if (sponsorshipsError) throw new Error(`Database read failed: ${sponsorshipsError.message}`);
  const sponsorship = sponsorships?.[0];
  if (!sponsorship?.sponsorship_package_id) return; // no package: nothing to itemise

  const { data: items, error: itemsError } = await supabase
    .from("sponsorship_package_items")
    .select("id, item_label, item_type, cost, need_type_id")
    .eq("package_id", sponsorship.sponsorship_package_id)
    .order("sort_order", { ascending: true });
  if (itemsError) throw new Error(`Database read failed: ${itemsError.message}`);
  if (!items || items.length === 0) return;

  const totalCost = items.reduce((s, i) => s + Number(i.cost || 0), 0);
  if (totalCost <= 0) return;

  // 2) Distribute the allocation pro-rata across package lines.
  const lines = items.map((it) => {
    const ratio = Number(it.cost || 0) / totalCost;
    return {
      organization_id: args.organization_id,
      allocation_id: args.allocation_id,
      need_type_id: it.need_type_id ?? null,
      package_item_id: it.id,
      beneficiary_id: args.beneficiary_id,
      amount_native: Number((args.amount_native * ratio).toFixed(2)),
      native_currency: args.native_currency,
      amount_base: Number((args.amount_base * ratio).toFixed(2)),
      base_currency: args.base_currency,
      label: it.item_label,
    };
  });
  const { error: liErr } = await supabase.from("allocation_line_items").insert(lines);
  if (liErr) throw liErr;

  // 3) Update beneficiary_needs: mark met / partially_met per need_type.
  //    A need is 'met' when total allocated (base) >= estimated_cost.
  const needIds = Array.from(new Set(items.map((i) => i.need_type_id).filter(Boolean))) as string[];
  if (needIds.length === 0) return;

  const { data: existingNeeds, error: existingNeedsError } = await supabase
    .from("beneficiary_needs")
    .select("id, need_type_id, estimated_cost, status")
    .eq("organization_id", args.organization_id)
    .eq("beneficiary_id", args.beneficiary_id)
    .in("need_type_id", needIds);
  if (existingNeedsError) throw new Error(`Database read failed: ${existingNeedsError.message}`);

  // Aggregate all historical line items for this beneficiary+need_type
  const { data: history, error: historyError } = await supabase
    .from("allocation_line_items")
    .select("need_type_id, amount_base")
    .eq("organization_id", args.organization_id)
    .eq("beneficiary_id", args.beneficiary_id)
    .in("need_type_id", needIds);
  if (historyError) throw new Error(`Database read failed: ${historyError.message}`);
  const totalByNeed = new Map<string, number>();
  (history ?? []).forEach((h: any) => {
    if (!h.need_type_id) return;
    totalByNeed.set(h.need_type_id, (totalByNeed.get(h.need_type_id) ?? 0) + Number(h.amount_base ?? 0));
  });

  for (const bn of existingNeeds ?? []) {
    const funded = totalByNeed.get(bn.need_type_id!) ?? 0;
    const est = Number(bn.estimated_cost ?? 0);
    let newStatus: string = bn.status;
    if (est > 0 && funded >= est) newStatus = "met";
    else if (funded > 0) newStatus = "partially_met";
    if (newStatus !== bn.status) {
      {
        const { error: writeError } = await supabase
        .from("beneficiary_needs")
        .update({ status: newStatus, met_by_sponsorship_id: sponsorship.id })
        .eq("id", bn.id);
        if (writeError) throw new Error(`update beneficiary_needs failed: ${writeError.message}`);
      }
    }
  }
}

async function allocateDonation(supabase: SupabaseClient, donationId: string, actorId: string | null) {
  const { data: donation, error: dErr } = await supabase
    .from("donations")
    .select("id, organization_id, donor_account_id, donation_intent_id, amount, currency, completed_at")
    .eq("id", donationId)
    .maybeSingle();
  if (dErr) throw dErr;
  if (!donation) return json(404, { error: "donation_not_found" });
  if (!donation.donor_account_id) {
    return json(400, { error: "donation_missing_donor_account", message: "Donation has no donor_account_id — cannot allocate." });
  }
  if (!donation.amount || Number(donation.amount) <= 0) {
    return json(400, { error: "invalid_amount" });
  }

  const orgId = donation.organization_id as string;
  const nativeCur = (donation.currency || "KES").toUpperCase();
  const baseCur = await getBaseCurrency(supabase, orgId);
  const { rate: fxRate, at: fxAtSrc } = await getFxRate(supabase, nativeCur, baseCur);
  const fxAt = new Date().toISOString(); // capture at allocation time
  const amountNative = Number(donation.amount);
  const amountBase = amountNative * fxRate;

  // Intent — defaults to unrestricted
  let intent: any = null;
  if (donation.donation_intent_id) {
    const { data, error: queryError } = await supabase
      .from("donation_intents")
      .select("*")
      .eq("id", donation.donation_intent_id)
      .maybeSingle();
    if (queryError) throw new Error(`Database read failed: ${queryError.message}`);
    intent = data;
  }
  const kind: string = intent?.kind ?? "unrestricted";
  // Restriction is driven by the intent. Default: beneficiary/project = restricted,
  // program-level defaults to unrestricted unless the donor said otherwise.
  const restriction: "restricted" | "unrestricted" | "time_restricted" =
    (intent?.restriction as any) ??
    (kind === "unrestricted" ? "unrestricted" : kind === "program" ? "unrestricted" : "restricted");

  const allocations: any[] = [];

  // Decide scope + pool
  let scope: "direct_beneficiary" | "project_pool" | "program_unrestricted";
  let scopeBen: string | null = null;
  let scopeProj: string | null = null;
  let scopeProg: string | null = null;

  if (kind === "beneficiary" && intent?.target_beneficiary_id && intent?.lock_to_beneficiary !== false) {
    scope = "direct_beneficiary";
    scopeBen = intent.target_beneficiary_id;
  } else if (kind === "project" && intent?.target_project_id) {
    scope = "project_pool";
    scopeProj = intent.target_project_id;
  } else {
    scope = "program_unrestricted";
    scopeProg = intent?.target_program_id ?? null;
  }

  // 1) Credit pool
  const pool = await upsertPool(supabase, {
    organization_id: orgId,
    donor_account_id: donation.donor_account_id,
    scope, scope_beneficiary_id: scopeBen, scope_project_id: scopeProj, scope_program_id: scopeProg,
    currency: nativeCur,
    add_native: amountNative, add_base: amountBase,
    fx_rate: fxRate, fx_at: fxAt,
    restriction,
  });

  // 2) Eager allocation
  if (scope === "direct_beneficiary") {
    // Passthrough: full allocation to the beneficiary, decrement pool
    const { data: alloc, error } = await supabase
      .from("allocations")
      .insert({
        organization_id: orgId,
        donor_pool_id: pool!.id,
        donor_account_id: donation.donor_account_id,
        donation_id: donation.id,
        beneficiary_id: scopeBen,
        project_id: null,
        program_id: intent?.target_program_id ?? null,
        scope,
        amount_native: amountNative,
        native_currency: nativeCur,
        fx_rate: fxRate,
        fx_at: fxAt,
        amount_base: amountBase,
        base_currency: baseCur,
        status: "active",
        restriction,
        allocated_by: actorId,
      })
      .select("*")
      .single();
    if (error) throw error;
    await decrementPool(supabase, pool!.id, amountNative, amountBase);
    allocations.push(alloc);

    // --- Itemise by sponsorship package (needs-based breakdown) ------
    try {
      await itemiseByPackage(supabase, {
        organization_id: orgId,
        allocation_id: alloc.id,
        beneficiary_id: scopeBen!,
        donor_account_id: donation.donor_account_id!,
        amount_native: amountNative,
        amount_base: amountBase,
        native_currency: nativeCur,
        base_currency: baseCur,
      });
    } catch (e) {
      console.error("itemiseByPackage failed:", (e as Error).message);
    }
  } else if (scope === "project_pool") {
    // Rank active enrolled beneficiaries in the project; allocate until pool empty
    const { data: enrolled, error: enrolledError } = await supabase
      .from("beneficiary_services")
      .select("beneficiary_id, created_at")
      .eq("organization_id", orgId)
      .eq("project_id", scopeProj!)
      .eq("status", "active")
      .order("created_at", { ascending: true });
    if (enrolledError) throw new Error(`Database read failed: ${enrolledError.message}`);

    // Per-beneficiary cap from project metadata (optional)
    const { data: proj, error: projError } = await supabase
      .from("projects")
      .select("id, program_id")
      .eq("id", scopeProj!)
      .maybeSingle();
    if (projError) throw new Error(`Database read failed: ${projError.message}`);
    const perBenCap: number | null = null; // unlimited by default

    // Rank by eligibility_score DESC (primary), then risk DESC (tiebreaker).
    const benIds = Array.from(new Set((enrolled ?? []).map((e: any) => e.beneficiary_id).filter(Boolean)));
    let ordered: string[] = benIds;
    if (benIds.length > 0) {
      const [{ data: elig }, { data: risks }] = await Promise.all([
        supabase
          .from("beneficiary_eligibility_scores")
          .select("beneficiary_id, score, eligible")
          .eq("project_id", scopeProj!)
          .in("beneficiary_id", benIds),
        supabase
          .from("beneficiary_risk_scores")
          .select("beneficiary_id, overall_risk")
          .in("beneficiary_id", benIds),
      ]);
      const eligMap = new Map<string, { score: number; eligible: boolean }>();
      (elig ?? []).forEach((r: any) => eligMap.set(r.beneficiary_id, { score: Number(r.score ?? 0), eligible: !!r.eligible }));
      const riskMap = new Map<string, number>();
      (risks ?? []).forEach((r: any) => riskMap.set(r.beneficiary_id, Number(r.overall_risk ?? 0)));
      ordered = [...benIds].sort((a, b) => {
        const ea = eligMap.get(a)?.score ?? 0;
        const eb = eligMap.get(b)?.score ?? 0;
        if (eb !== ea) return eb - ea;
        return (riskMap.get(b) ?? 0) - (riskMap.get(a) ?? 0);
      });
    }

    let remainingNative = amountNative;
    let remainingBase = amountBase;
    for (const bId of ordered) {
      if (remainingNative <= 0.0000001) break;
      const slice = perBenCap ? Math.min(perBenCap, remainingNative) : remainingNative; // distribute fully when no cap
      // With no cap, the first beneficiary in queue receives full remaining pool —
      // not desirable. Instead default to equal split when no explicit cap.
      const sliceNative = perBenCap ? slice : amountNative / ordered.length;
      const finalSlice = Math.min(sliceNative, remainingNative);
      const finalBase = finalSlice * fxRate;
      const { data: alloc, error } = await supabase
        .from("allocations")
        .insert({
          organization_id: orgId,
          donor_pool_id: pool!.id,
          donor_account_id: donation.donor_account_id,
          donation_id: donation.id,
          beneficiary_id: bId,
          project_id: scopeProj,
          program_id: proj?.program_id ?? null,
          scope,
          amount_native: finalSlice,
          native_currency: nativeCur,
          fx_rate: fxRate,
          fx_at: fxAt,
          amount_base: finalBase,
          base_currency: baseCur,
          status: "active",
          restriction,
          allocated_by: actorId,
        })
        .select("*")
        .single();
      if (error) throw error;
      allocations.push(alloc);
      await decrementPool(supabase, pool!.id, finalSlice, finalBase);
      remainingNative -= finalSlice;
      remainingBase -= finalBase;
    }
    // Any remainder stays in the pool (no enrolled beneficiaries case)
  } else {
    // program_unrestricted: held in pool, no auto-distribution
  }

  const { data: poolAfter, error: poolAfterError } = await supabase
    .from("donor_pools")
    .select("id, balance_native, balance_base, currency")
    .eq("id", pool!.id)
    .single();
  if (poolAfterError) throw new Error(`Database read failed: ${poolAfterError.message}`);

  return json(200, {
    success: true,
    allocations,
    poolBalanceAfter: poolAfter,
    fxRate,
    fxAt,
    scope,
    intentKind: kind,
    restriction,
  });
}

// --- EXIT BENEFICIARY ---------------------------------------------------
async function exitBeneficiary(
  supabase: SupabaseClient,
  args: { beneficiaryId: string; projectId: string; resolution: "redirect" | "hold"; redirectBeneficiaryId?: string; reason: string },
  actorId: string | null,
) {
  if (!args.beneficiaryId || !args.projectId) return json(400, { error: "missing_args" });
  if (!args.reason || args.reason.trim().length < 3) return json(400, { error: "reason_required" });
  if (args.resolution === "redirect" && !args.redirectBeneficiaryId) {
    return json(400, { error: "redirect_target_required" });
  }

  const { data: actives, error } = await supabase
    .from("allocations")
    .select("*")
    .eq("beneficiary_id", args.beneficiaryId)
    .eq("project_id", args.projectId)
    .eq("status", "active");
  if (error) throw error;
  if (!actives || actives.length === 0) {
    return json(200, { success: true, affected: 0, message: "No active allocations to resolve." });
  }

  const results: any[] = [];
  for (const a of actives) {
    const beforeStatus = a.status;
    const beforeBen = a.beneficiary_id;
    let afterStatus: string;
    let afterBen: string | null = beforeBen;
    let childAllocation: any = null;

    if (args.resolution === "redirect") {
      // Mark original as redirected
      const { error: uErr } = await supabase
        .from("allocations")
        .update({ status: "redirected", reason: args.reason })
        .eq("id", a.id);
      if (uErr) throw uErr;
      afterStatus = "redirected";

      // Create child allocation for the redirect target
      const { data: child, error: cErr } = await supabase
        .from("allocations")
        .insert({
          organization_id: a.organization_id,
          donor_pool_id: a.donor_pool_id,
          donor_account_id: a.donor_account_id,
          donation_id: a.donation_id,
          beneficiary_id: args.redirectBeneficiaryId,
          project_id: a.project_id,
          program_id: a.program_id,
          scope: a.scope,
          amount_native: a.amount_native,
          native_currency: a.native_currency,
          fx_rate: a.fx_rate,
          fx_at: a.fx_at,
          amount_base: a.amount_base,
          base_currency: a.base_currency,
          status: "active",
          reason: `Redirected from beneficiary ${a.beneficiary_id}: ${args.reason}`,
          allocated_by: actorId,
          parent_allocation_id: a.id,
        })
        .select("*")
        .single();
      if (cErr) throw cErr;
      childAllocation = child;
      afterBen = args.redirectBeneficiaryId!;
    } else {
      // hold: mark held, re-credit the project pool (NEVER refund)
      const { error: uErr } = await supabase
        .from("allocations")
        .update({ status: "held", reason: args.reason })
        .eq("id", a.id);
      if (uErr) throw uErr;
      afterStatus = "held";
      // Re-credit the donor pool that originated this allocation
      const { data: cur, error: curError } = await supabase
        .from("donor_pools")
        .select("balance_native, balance_base")
        .eq("id", a.donor_pool_id)
        .single();
      if (curError) throw new Error(`Database read failed: ${curError.message}`);
      if (cur) {
        {
          const { error: writeError } = await supabase
          .from("donor_pools")
          .update({
            balance_native: Number(cur.balance_native) + Number(a.amount_native),
            balance_base: Number(cur.balance_base) + Number(a.amount_base),
          })
          .eq("id", a.donor_pool_id);
          if (writeError) throw new Error(`update donor_pools failed: ${writeError.message}`);
        }
      }
    }

    // Log the override
    if (actorId) {
      {
        const { error: writeError } = await supabase.from("allocation_overrides").insert({
        organization_id: a.organization_id,
        allocation_id: a.id,
        overridden_by: actorId,
        reason: args.reason,
        before_status: beforeStatus,
        after_status: afterStatus,
        before_beneficiary_id: beforeBen,
        after_beneficiary_id: afterBen,
      });
        if (writeError) throw new Error(`insert allocation_overrides failed: ${writeError.message}`);
      }
    }

    results.push({ allocation_id: a.id, after_status: afterStatus, child_allocation: childAllocation });
  }

  return json(200, { success: true, affected: results.length, results });
}

// --- REQUEST HANDLER ----------------------------------------------------
// --- TOP UP PROJECT FROM PROGRAM UNRESTRICTED POOL ---------------------
async function topUpProject(
  supabase: SupabaseClient,
  args: { sourcePoolId: string; projectId: string; amountNative: number; reason: string },
  actorId: string | null,
) {
  if (!args.sourcePoolId || !args.projectId) return json(400, { error: "missing_args" });
  if (!args.amountNative || args.amountNative <= 0) return json(400, { error: "invalid_amount" });
  if (!args.reason || args.reason.trim().length < 3) return json(400, { error: "reason_required" });

  const { data: src, error: pErr } = await supabase
    .from("donor_pools")
    .select("*")
    .eq("id", args.sourcePoolId)
    .maybeSingle();
  if (pErr) throw pErr;
  if (!src) return json(404, { error: "source_pool_not_found" });

  if (src.scope !== "program_unrestricted") {
    return json(400, {
      error: "invalid_source_scope",
      message: "Only program-unrestricted pools can top up projects.",
    });
  }
  if (src.restriction !== "unrestricted") {
    return json(400, {
      error: "restricted_funds_blocked",
      message: "Restricted program funds cannot be moved to a project. Only unrestricted program funds may top up projects.",
    });
  }
  if (Number(src.balance_native) < args.amountNative) {
    return json(400, { error: "insufficient_balance", message: "Source pool has insufficient balance." });
  }

  const { data: proj, error: prErr } = await supabase
    .from("projects")
    .select("id, organization_id, program_id")
    .eq("id", args.projectId)
    .maybeSingle();
  if (prErr) throw prErr;
  if (!proj || proj.organization_id !== src.organization_id) {
    return json(400, { error: "project_org_mismatch" });
  }

  const fxRate = Number(src.last_fx_rate ?? 1);
  const fxAt = new Date().toISOString();
  const amountBase = args.amountNative * fxRate;
  const baseCur = await getBaseCurrency(supabase, src.organization_id);

  // 1) Debit source pool
  await decrementPool(supabase, src.id, args.amountNative, amountBase);

  // 2) Credit destination project pool (restricted to project)
  const dest = await upsertPool(supabase, {
    organization_id: src.organization_id,
    donor_account_id: src.donor_account_id,
    scope: "project_pool",
    scope_beneficiary_id: null,
    scope_project_id: args.projectId,
    scope_program_id: proj.program_id ?? null,
    currency: src.currency,
    add_native: args.amountNative,
    add_base: amountBase,
    fx_rate: fxRate,
    fx_at: fxAt,
    restriction: "restricted",
  });

  // 3) Log an allocation row for auditability
  const { data: alloc, error: aErr } = await supabase
    .from("allocations")
    .insert({
      organization_id: src.organization_id,
      donor_pool_id: dest!.id,
      donor_account_id: src.donor_account_id,
      donation_id: null,
      beneficiary_id: null,
      project_id: args.projectId,
      program_id: proj.program_id ?? null,
      scope: "project_pool",
      amount_native: args.amountNative,
      native_currency: src.currency,
      fx_rate: fxRate,
      fx_at: fxAt,
      amount_base: amountBase,
      base_currency: baseCur,
      status: "active",
      restriction: "restricted",
      reason: `Program top-up: ${args.reason}`,
      allocated_by: actorId,
    })
    .select("*")
    .single();
  if (aErr) throw aErr;

  // 4) Log override for audit trail
  if (actorId) {
    {
      const { error: writeError } = await supabase.from("allocation_overrides").insert({
      organization_id: src.organization_id,
      allocation_id: alloc.id,
      overridden_by: actorId,
      reason: `Top-up from unrestricted program pool ${src.id}: ${args.reason}`,
      before_status: "active",
      after_status: "active",
      before_beneficiary_id: null,
      after_beneficiary_id: null,
    });
      if (writeError) throw new Error(`insert allocation_overrides failed: ${writeError.message}`);
    }
  }

  return json(200, { success: true, allocation: alloc, destinationPoolId: dest!.id });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Reject unauthenticated direct calls before any elevated reads or writes.
    let actorId: string | null = null;
    const token = req.headers.get('Authorization')?.replace(/^Bearer /, '') || '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const server = !!serviceKey && token === serviceKey;
    if (!server) {
      if (!token) return json(401, { error: 'authentication required' });
      const { data, error: authError } = await supabase.auth.getUser(token);
      if (authError || !data.user) return json(401, { error: 'authentication required' });
      actorId = data.user.id;
    }

    const body = await req.json().catch(() => ({}));
    await authorizeAllocation(supabase, actorId, server, body);
    const mode = String(body?.mode || '').toLowerCase();

    if (mode === ALLOCATION_MODE.DONATION.toLowerCase()) {
      if (!body.donationId) return json(400, { error: "donationId_required" });
      return await allocateDonation(supabase, body.donationId, actorId);
    }
    if (mode === ALLOCATION_MODE.EXIT.toLowerCase()) {
      return await exitBeneficiary(supabase, {
        beneficiaryId: body.beneficiaryId,
        projectId: body.projectId,
        resolution: body.resolution,
        redirectBeneficiaryId: body.redirectBeneficiaryId,
        reason: body.reason,
      }, actorId);
    }
    if (mode === ALLOCATION_MODE.TOP_UP.toLowerCase()) {
      return await topUpProject(supabase, {
        sourcePoolId: body.sourcePoolId,
        projectId: body.projectId,
        amountNative: Number(body.amountNative),
        reason: body.reason,
      }, actorId);
    }
    return json(400, { error: "unknown_mode", message: "mode must be 'allocate_donation' or 'exit_beneficiary'" });
  } catch (err) {
    console.error("allocation-engine error:", err);
    return json(500, { error: "internal_error", message: (err as Error).message });
  }
});