import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { sameValue } from "@/lib/donorTeam";
import { useDonorPortal } from "@/hooks/useDonorPortal";
import { DonorReportRouter } from "@/components/reports/DonorReportRouter";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { FileBarChart } from "lucide-react";
import { programmesByChildFrom, toSearchPeople } from "@/lib/donorPortalDisplay";

/**
 * Portal-scoped donor reports: the donor picks whole portfolio, one programme or one
 * beneficiary; the member's role decides money sections and child-level reports.
 */
export function DonorReportsTab({ periodStart, periodEnd }: { periodStart?: string; periodEnd?: string } = {}) {
  const { donorAccount, isLoading, access, programmes, activeEnrollments, sponsoredBeneficiaries, currency } = useDonorPortal() as any;
  const byChild = useMemo(() => programmesByChildFrom(activeEnrollments || []), [activeEnrollments]);
  const isFinance = sameValue(access?.role, 'finance');
  // Finance members cannot list children elsewhere in the portal; the report lookup returns consented names only.
  const financeChildren = useQuery({
    queryKey: ['donor-report-children', donorAccount?.id],
    enabled: !!donorAccount?.id && isFinance,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc('get_donor_period_report', { _account: donorAccount.id, _scope: 'children', _target: null, _start: '2000-01-01', _end: '2000-01-01' });
      if (error) { toast.error(`Could not load children: ${error.message}`); throw error; }
      return (data || []) as { id: string; name: string | null }[];
    },
  });
  const people = useMemo(() => isFinance
    ? (financeChildren.data || []).map((c) => ({ id: c.id, name: c.name || 'Sponsored participant', consented: !!c.name, photoUrl: null, age: null, code: null, programmes: [], searchTerms: [c.name] }))
    : toSearchPeople(sponsoredBeneficiaries || [], byChild), [isFinance, financeChildren.data, sponsoredBeneficiaries, byChild]);

  if (isLoading) return <Skeleton className="h-40 w-full rounded-xl" />;
  if (!donorAccount?.id) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-muted-foreground text-sm">
          <FileBarChart className="h-8 w-8 mx-auto mb-2 opacity-30" />
          Reports will appear here once the organisation has recorded your contributions.
        </CardContent>
      </Card>
    );
  }
  return (
    <DonorReportRouter
      key={`${periodStart}:${periodEnd}`}
      initialPeriodStart={periodStart}
      initialPeriodEnd={periodEnd}
      fixedDonorAccountId={donorAccount.id}
      portal={{
        programmes: programmes || [], people, sponsored: sponsoredBeneficiaries || [], programmesByChild: byChild,
        canSeeChildren: !!access?.children, canOpenChildReports: !!access?.children || isFinance, canSeeMoney: !!access?.money, currency,
      }}
    />
  );
}
