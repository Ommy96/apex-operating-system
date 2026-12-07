import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useOrganization } from "@/hooks/useOrganization";
import { useDonorScope, type DonorScopeEntry } from "@/hooks/useDonorScope";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ProjectDonorReport } from "./ProjectDonorReport";
import { ProgramRollupDonorReport } from "./ProgramRollupDonorReport";
import { UnrestrictedDonorReport } from "./UnrestrictedDonorReport";
import { SponsorBeneficiaryReport } from "./SponsorBeneficiaryReport";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BeneficiarySearchCombobox, type SearchPerson } from "@/components/donor-portal/BeneficiarySearchCombobox";
import { DonorChildReport } from "@/components/donor-portal/DonorChildReport";

const sb = supabase as any;

interface Props {
  /** Portal mode locks the donor to a given account and hides picker. */
  fixedDonorAccountId?: string;
  /** Optional default period. */
  initialPeriodStart?: string;
  initialPeriodEnd?: string;
  /** Portal mode: donor-safe data and role, used by the scope picker. */
  portal?: {
    programmes: { id: string; name: string; count: number }[];
    people: SearchPerson[];
    sponsored: any[];
    programmesByChild: Map<string, { id: string; name: string }[]>;
    canSeeChildren: boolean;
    canSeeMoney: boolean;
    currency: string;
    organizationName?: string;
  };
}

type PortalScope = 'portfolio' | 'programme' | 'beneficiary';
const SCOPE = { PORTFOLIO: 'portfolio', PROGRAMME: 'programme', BENEFICIARY: 'beneficiary' } as const;

/**
 * Scope-aware donor report generator.
 *
 * Admin usage: pick any donor in the org, we detect their funding scope(s)
 * and propose the right report shape(s).
 * Portal usage: pass `fixedDonorAccountId`; the donor sees only reports
 * matching their own scope.
 */
export function DonorReportRouter({
  fixedDonorAccountId,
  initialPeriodStart,
  initialPeriodEnd,
  portal,
}: Props) {
  const { currentOrganization } = useOrganization();
  const orgId = currentOrganization?.organization_id;
  const orgName = (currentOrganization as any)?.organization_name;

  const [donorId, setDonorId] = useState<string | null>(fixedDonorAccountId ?? null);
  const today = new Date().toISOString().slice(0, 10);
  const ninetyAgo = new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString().slice(0, 10);
  const [periodStart, setPeriodStart] = useState(initialPeriodStart || ninetyAgo);
  const [periodEnd, setPeriodEnd] = useState(initialPeriodEnd || today);
  const [dropped, setDropped] = useState<Set<string>>(new Set());

  const donorsQ = useQuery({
    queryKey: ["donor-accounts-list", orgId],
    enabled: !!orgId && !fixedDonorAccountId,
    queryFn: async () => {
      const { data } = await sb
        .from("donor_accounts")
        .select("id, donor_name, email")
        .eq("organization_id", orgId)
        .eq("is_active", true)
        .order("donor_name");
      return data || [];
    },
  });

  const scopeQ = useDonorScope(donorId);

  const activeDonor = useMemo(
    () =>
      fixedDonorAccountId
        ? { id: fixedDonorAccountId, donor_name: "You" }
        : (donorsQ.data || []).find((d: any) => d.id === donorId),
    [donorsQ.data, donorId, fixedDonorAccountId],
  );

  const scopes = (scopeQ.data?.scopes || []).filter(
    (s) => !dropped.has(`${s.kind}:${s.targetId ?? "-"}`),
  );

  const beneficiaryScopes = scopes.filter((s) => s.kind === "beneficiary");

  // Portal scope picker, remembered for the browser session.
  const storageKey = `donor-report-scope:${fixedDonorAccountId ?? ''}`;
  const saved = (() => { try { return JSON.parse(sessionStorage.getItem(storageKey) || 'null'); } catch { return null; } })();
  const [portalScope, setPortalScope] = useState<PortalScope>(saved?.scope ?? SCOPE.PORTFOLIO);
  const [portalProgramme, setPortalProgramme] = useState<string>(saved?.programme ?? '');
  const [portalChild, setPortalChild] = useState<string>(saved?.child ?? '');
  const [childSearch, setChildSearch] = useState('');
  const [generated, setGenerated] = useState<{ scope: PortalScope; programme: string; child: string } | null>(null);
  const effectiveScope: PortalScope = portalScope === SCOPE.BENEFICIARY && !portal?.canSeeChildren ? SCOPE.PORTFOLIO : portalScope;
  const remember = (next: { scope: PortalScope; programme: string; child: string }) => {
    try { sessionStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* storage unavailable */ }
  };
  const ready = effectiveScope === SCOPE.PORTFOLIO || (effectiveScope === SCOPE.PROGRAMME && !!portalProgramme) || (effectiveScope === SCOPE.BENEFICIARY && !!portalChild);
  const generate = () => {
    const next = { scope: effectiveScope, programme: portalProgramme, child: portalChild };
    remember(next); setGenerated(next);
  };

  if (portal && fixedDonorAccountId) {
    const childPerson = generated?.scope === SCOPE.BENEFICIARY ? portal.sponsored.find((p: any) => p.beneficiary?.id === generated.child) : null;
    const portfolioProgrammes = portal.programmes.filter((p) => p.count > 0);
    const childName = portal.people.find((p) => p.id === portalChild)?.name;
    return (
      <div className="space-y-4">
        <Card>
          <CardHeader><CardTitle className="text-base">Generate a report</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div>
                <Label htmlFor="donor-report-scope">Report for</Label>
                <Select value={effectiveScope} onValueChange={(v) => { setPortalScope(v as PortalScope); setGenerated(null); remember({ scope: v as PortalScope, programme: portalProgramme, child: portalChild }); }}>
                  <SelectTrigger id="donor-report-scope"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SCOPE.PORTFOLIO}>Whole portfolio</SelectItem>
                    <SelectItem value={SCOPE.PROGRAMME}>A programme</SelectItem>
                    {portal.canSeeChildren && <SelectItem value={SCOPE.BENEFICIARY}>A beneficiary</SelectItem>}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Period start</Label>
                <Input type="date" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} />
              </div>
              <div>
                <Label>Period end</Label>
                <Input type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} />
              </div>
            </div>
            {effectiveScope === SCOPE.PROGRAMME && (
              <div className="max-w-md">
                <Label htmlFor="donor-report-programme">Programme</Label>
                <Select value={portalProgramme} onValueChange={(v) => { setPortalProgramme(v); setGenerated(null); }}>
                  <SelectTrigger id="donor-report-programme"><SelectValue placeholder="Choose a programme" /></SelectTrigger>
                  <SelectContent>
                    {portfolioProgrammes.map((p) => <SelectItem key={p.id} value={p.id}>{p.name} ({p.count})</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            {effectiveScope === SCOPE.BENEFICIARY && (
              <div className="max-w-md space-y-1">
                <Label>Beneficiary</Label>
                <BeneficiarySearchCombobox people={portal.people} value={childSearch} onValueChange={setChildSearch}
                  onSelect={(id) => { setPortalChild(id); setChildSearch(''); setGenerated(null); }} />
                {portalChild && <p className="text-xs text-muted-foreground">Selected: <span className="font-medium text-donor-heading">{childName || 'Sponsored participant'}</span></p>}
              </div>
            )}
            <Button onClick={generate} disabled={!ready}>Generate report</Button>
          </CardContent>
        </Card>

        {generated?.scope === SCOPE.PORTFOLIO && (
          portfolioProgrammes.length === 0 && scopes.length === 0
            ? <p className="text-sm text-muted-foreground">No programmes or funding are recorded for your account yet.</p>
            : <>
                {portfolioProgrammes.map((p) => (
                  <ProgramRollupDonorReport key={`pg-${p.id}`} programId={p.id} donorAccountId={fixedDonorAccountId}
                    organizationName={portal.organizationName} periodStart={periodStart} periodEnd={periodEnd} showMoney={portal.canSeeMoney} />
                ))}
                {portal.canSeeMoney && scopes.filter((s) => s.kind === "unrestricted").map(() => (
                  <UnrestrictedDonorReport key="u" donorAccountId={fixedDonorAccountId} organizationName={portal.organizationName} periodStart={periodStart} periodEnd={periodEnd} />
                ))}
              </>
        )}
        {generated?.scope === SCOPE.PROGRAMME && generated.programme && (
          <ProgramRollupDonorReport key={`pg-${generated.programme}`} programId={generated.programme} donorAccountId={fixedDonorAccountId}
            organizationName={portal.organizationName} periodStart={periodStart} periodEnd={periodEnd} showMoney={portal.canSeeMoney} />
        )}
        {childPerson && portal.canSeeChildren && (
          <DonorChildReport person={childPerson} programmes={portal.programmesByChild.get(generated!.child) || []}
            organizationName={portal.organizationName} periodStart={periodStart} periodEnd={periodEnd}
            showMoney={portal.canSeeMoney} currency={portal.currency} />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Scope-aware donor report</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {!fixedDonorAccountId && (
              <div>
                <Label>Donor</Label>
                <Select value={donorId ?? ""} onValueChange={(v) => { setDonorId(v); setDropped(new Set()); }}>
                  <SelectTrigger><SelectValue placeholder="Select donor…" /></SelectTrigger>
                  <SelectContent>
                    {(donorsQ.data || []).map((d: any) => (
                      <SelectItem key={d.id} value={d.id}>{d.donor_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div>
              <Label>Period start</Label>
              <Input type="date" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} />
            </div>
            <div>
              <Label>Period end</Label>
              <Input type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} />
            </div>
          </div>

          {donorId && scopeQ.isLoading && <Skeleton className="h-12 w-full" />}

          {donorId && !scopeQ.isLoading && (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">
                Detected funding scope(s) for <span className="font-medium">{activeDonor?.donor_name}</span> — the
                right report shape is generated for each. Remove any you don't need.
              </p>
              <div className="flex flex-wrap gap-2">
                {scopes.length === 0 && (
                  <span className="text-sm text-muted-foreground">No funding recorded for this donor.</span>
                )}
                {scopes.map((s) => (
                  <Badge key={`${s.kind}:${s.targetId}`} variant="secondary" className="gap-1">
                    <span className="capitalize">{s.kind}</span>: {s.targetName}
                    <button
                      type="button"
                      onClick={() =>
                        setDropped((d) => new Set([...d, `${s.kind}:${s.targetId ?? "-"}`]))
                      }
                      className="ml-1 opacity-60 hover:opacity-100"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {donorId && scopes.map((s: DonorScopeEntry) => {
        if (s.kind === "project" && s.targetId) {
          return (
            <ProjectDonorReport
              key={`p-${s.targetId}`}
              projectId={s.targetId}
              donorAccountId={donorId}
              organizationName={orgName}
              restriction={s.restriction}
              periodStart={periodStart}
              periodEnd={periodEnd}
            />
          );
        }
        if (s.kind === "program" && s.targetId) {
          return (
            <ProgramRollupDonorReport
              key={`pg-${s.targetId}`}
              programId={s.targetId}
              donorAccountId={donorId}
              organizationName={orgName}
              restriction={s.restriction}
              periodStart={periodStart}
              periodEnd={periodEnd}
            />
          );
        }
        if (s.kind === "unrestricted") {
          return (
            <UnrestrictedDonorReport
              key="u"
              donorAccountId={donorId}
              organizationName={orgName}
              periodStart={periodStart}
              periodEnd={periodEnd}
            />
          );
        }
        return null;
      })}

      {donorId && beneficiaryScopes.length > 0 && (
        <SponsorBeneficiaryReport
          organizationName={orgName}
          periodStart={periodStart}
          periodEnd={periodEnd}
          restriction={beneficiaryScopes[0].restriction}
          sponsored={beneficiaryScopes.map((s) => ({
            beneficiaryId: s.targetId!,
            beneficiaryName: s.targetName,
            totalGiven: s.totalGiven,
          }))}
        />
      )}
    </div>
  );
}