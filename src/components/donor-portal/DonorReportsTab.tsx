import { useMemo } from "react";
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
export function DonorReportsTab() {
  const { donorAccount, isLoading, access, programmes, activeEnrollments, sponsoredBeneficiaries, currency, org } = useDonorPortal() as any;
  const byChild = useMemo(() => programmesByChildFrom(activeEnrollments || []), [activeEnrollments]);
  const people = useMemo(() => toSearchPeople(sponsoredBeneficiaries || [], byChild), [sponsoredBeneficiaries, byChild]);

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
      fixedDonorAccountId={donorAccount.id}
      portal={{
        programmes: programmes || [], people, sponsored: sponsoredBeneficiaries || [], programmesByChild: byChild,
        canSeeChildren: !!access?.children, canSeeMoney: !!access?.money, currency, organizationName: org?.name,
      }}
    />
  );
}
