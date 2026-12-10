import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useOrganization } from '@/hooks/useOrganization';
import { usePermissions } from '@/hooks/usePermissions';
import { useMyDataScope } from '@/hooks/useMyDataScope';
import { dashboardPages } from '@/hooks/useBeneficiaryCounts';
import { toast } from '@/hooks/use-toast';
import { dashboardFunding, programmeFunding, type FundingDonation, type FundingReceipt, openWork, pendingMilestone, pendingReport, DASHBOARD_RULES } from '@/lib/adminDashboard';
import { isActiveStatus, normaliseStatus } from '@/lib/statusHelpers';
import { achievementPercentage, classifyAchievement } from '@/lib/resultsFramework';

export function useAdminDashboard(activeIds: string[] = []) {
  const { currentOrganization } = useOrganization();
  const { user } = useAuth();
  const { can, hasActionInModule } = usePermissions();
  const scope = useMyDataScope();
  const orgId = currentOrganization?.organization_id;
  const ready = !!orgId && !!scope.data;
  const scoped = scope.data?.scope !== 'organization';
  const key = [orgId, user?.id, scope.data];
  const today = new Date().toISOString().slice(0,10);
  const guard = async <T,>(label: string, fn: () => Promise<T>) => {
    try { return await fn(); } catch (error) {
      toast({ title: `Could not load ${label}`, description: String((error as any)?.message ?? error), variant: 'destructive' }); throw error;
    }
  };
  const org = (table: any, columns: string, column = 'organization_id') => supabase.from(table).select(columns).eq(column, orgId);
  const programmes = useQuery({
    queryKey: ['admin-dashboard-programmes', ...key, activeIds.join(',')], enabled: ready && can.viewPrograms, staleTime: 30_000,
    queryFn: () => guard('programmes', async () => {
      if (scoped && !scope.data?.programIds.length) return { programs: [] as any[], projects: [] as any[], enrollments: [] as any[], indicators: [] as any[], values: [] as any[], targets: [] as any[], milestones: [] as any[] };
      let p = org('programs', 'id,name,is_active').is('deleted_at', null);
      let j = org('projects', 'id,name,program_id,estimated_cost,sponsorship_required,status').is('deleted_at', null);
      if (scoped) { p = p.in('id', scope.data?.programIds ?? []); j = scope.data?.scope === 'project' ? j.in('id', scope.data.projectIds) : j.in('program_id', scope.data?.programIds ?? []); }
      const [programs, projects] = await Promise.all([dashboardPages<any>(p), dashboardPages<any>(j)]);
      const ids = programs.filter(p => p.is_active !== false).map(p => p.id);
      if (!ids.length) return { programs: [], projects, enrollments: [], indicators: [], values: [], targets: [], milestones: [] };
      const [enrollments, allIndicators, milestones] = await Promise.all([
        can.viewBeneficiaries ? dashboardPages<any>(org('beneficiary_services', 'id,program_id,beneficiary_id,status').in('program_id', ids)) : [],
        can.viewME || can.manageIndicators ? dashboardPages<any>(org('indicators', 'id,name,program_ids,trend_direction,target_value,is_active').is('deleted_at', null).eq('is_active', true)) : [],
        dashboardPages<any>(org('programme_milestones', 'id,title,due_date,status,program_id,project_id', 'org_id').is('deleted_at', null).in('program_id', ids)),
      ]);
      const indicators = allIndicators.filter(i => !scoped || i.program_ids?.some((id: string) => ids.includes(id)));
      const indicatorIds = indicators.map(i => i.id);
      const [values, targets] = indicatorIds.length ? await Promise.all([
        dashboardPages<any>(supabase.from('indicator_values').select('id,indicator_id,actual_value,denominator,period_end').in('indicator_id', indicatorIds).is('disaggregation_category_id', null)),
        dashboardPages<any>(supabase.from('indicator_targets').select('id,indicator_id,target_value,period_year').in('indicator_id', indicatorIds)),
      ]) : [[], []];
      return { programs: programs.filter(p => p.is_active !== false), projects, enrollments: enrollments.filter(e => isActiveStatus(e.status) && activeIds.includes(e.beneficiary_id)), indicators, values, targets, milestones: milestones.filter(m => pendingMilestone(m.status)) };
    }),
  });
  // Recalculate active enrolments when the shared beneficiary facts arrive.
  const programKey = activeIds.join(',');
  const finance = useQuery({
    queryKey: ['admin-dashboard-finance', ...key], enabled: ready && can.viewFinancials, staleTime: 30_000,
    queryFn: () => guard('funding', async () => {
      let receiptsQuery = org('beneficiary_donors', 'id,amount_received,currency,fx_snapshot,donation_id,program_id,beneficiary_id,donor_name,created_at,donation_date');
      let allocationsQuery = org('allocations', 'id,program_id,project_id,amount_base,base_currency,amount_native,native_currency,fx_snapshot,status');
      let transactionsQuery = org('financial_transactions', 'id,program_id,project_id,amount,currency,transaction_type');
      if (scoped) {
        if (!scope.data?.programIds.length) return { donations: [], receipts: [], allocations: [], transactions: [], deliveries: [], currency: 'KES', received: 0, unavailable: [] };
        receiptsQuery = receiptsQuery.in('program_id', scope.data.programIds);
        if (scope.data.scope === 'project') { allocationsQuery = allocationsQuery.in('project_id', scope.data.projectIds); transactionsQuery = transactionsQuery.in('project_id', scope.data.projectIds); }
        else { allocationsQuery = allocationsQuery.in('program_id', scope.data.programIds); transactionsQuery = transactionsQuery.in('program_id', scope.data.programIds); }
      }
      let activitiesQuery = org('activities', 'id,program_id,project_id');
      if (scoped) activitiesQuery = scope.data?.scope === 'project' ? activitiesQuery.in('project_id', scope.data.projectIds) : activitiesQuery.in('program_id', scope.data?.programIds ?? []);
      const [receipts, allocations, transactions, settings, activities] = await Promise.all([
        dashboardPages<FundingReceipt>(receiptsQuery), dashboardPages<any>(allocationsQuery), dashboardPages<any>(transactionsQuery),
        supabase.from('organizations').select('base_currency').eq('id', orgId).single(),
        dashboardPages<any>(activitiesQuery),
      ]);
      if (settings.error) throw settings.error;
      const currency = settings.data.base_currency || 'KES';
      let donationQuery = org('donations', 'id,amount,currency,status,fx_snapshot,donor_name,created_at,completed_at');
      const linkedIds = receipts.map(r => r.donation_id).filter(Boolean);
      const donations = scoped && !linkedIds.length ? [] : await dashboardPages<FundingDonation>(scoped ? donationQuery.in('id', linkedIds) : donationQuery);
      const deliveryRows = activities.length ? await dashboardPages<any>(org('activity_disbursements', 'id,activity_id,monetary_value,currency').in('activity_id', activities.map(a => a.id))) : [];
      const deliveries = deliveryRows.map(d => ({ ...d, program_id: activities.find(a => a.id === d.activity_id)?.program_id }));
      return { donations, receipts, allocations, transactions, deliveries, currency, ...dashboardFunding(donations, receipts, currency) };
    }),
  });
  const work = useQuery({
    queryKey: ['admin-dashboard-work', ...key, programKey], enabled: ready, staleTime: 30_000,
    queryFn: () => guard('work and deadlines', async () => {
      let grantsQuery = org('grants', 'id,grant_name,application_deadline,end_date,status');
      let reportsQuery = org('grant_reports', 'id,report_title,due_date,status,grant_id');
      let grantIds: string[] | null = null;
      if (scoped) {
        const links = scope.data?.programIds.length ? await dashboardPages<any>(supabase.from('grant_programs').select('id,grant_id').in('program_id', scope.data.programIds)) : [];
        grantIds = [...new Set(links.map(l => l.grant_id))];
        grantsQuery = grantsQuery.in('id', grantIds); reportsQuery = reportsQuery.in('grant_id', grantIds);
      }
      const [tasks, cases, complaints, duplicates, consent, grants, reports, recent] = await Promise.all([
        can.viewTasks ? dashboardPages<any>(org('staff_tasks', 'id,status,due_date')) : [],
        can.viewCases ? dashboardPages<any>(org('beneficiary_cases', 'id,case_status,case_type,is_sensitive').is('deleted_at', null)) : [],
        can.viewAccountability || can.manageComplaints ? dashboardPages<any>(org('complaints', 'id,status').is('deleted_at', null)) : [],
        can.viewME ? dashboardPages<any>(org('duplicate_candidates', 'id,status,beneficiary_id_a,beneficiary_id_b').is('deleted_at', null)) : [],
        can.viewCompliance ? dashboardPages<any>(org('consent_records', 'id,beneficiary_id,consent_given,status,expiry_date,withdrawal_date')) : [],
        can.viewFinancials && (!grantIds || grantIds.length) ? dashboardPages<any>(grantsQuery) : [],
        can.viewReports && (!grantIds || grantIds.length) ? dashboardPages<any>(reportsQuery) : [],
        can.viewBeneficiaries ? supabase.from('beneficiaries').select('id,created_at').eq('organization_id', orgId).is('deleted_at', null).gte('created_at', new Date(Date.now() - 7 * 86400000).toISOString()) : { data: [], error: null },
      ]);
      if (recent.error) throw recent.error;
      const validConsent = new Set(consent.filter(c => c.consent_given && !c.withdrawal_date && DASHBOARD_RULES.consentActive.includes(normaliseStatus(c.status) as 'active') && (!c.expiry_date || c.expiry_date >= today)).map(c => c.beneficiary_id));
      const openTasks = tasks.filter(t => openWork(t.status));
      const openCases = cases.filter(c => openWork(c.case_status));
      return { openTasks: openTasks.length, overdueTasks: openTasks.filter(t => t.due_date && t.due_date < today).length, openCases: openCases.length,
        safeguarding: can.viewSafeguarding && can.viewSensitiveCases ? openCases.filter(c => DASHBOARD_RULES.safeguarding.includes(normaliseStatus(c.case_type) as any)).length : 0,
        complaints: complaints.filter(c => openWork(c.status)).length,
        duplicates: duplicates.filter(d => DASHBOARD_RULES.pendingDuplicates.includes(normaliseStatus(d.status) as any) && (activeIds.includes(d.beneficiary_id_a) || activeIds.includes(d.beneficiary_id_b))).length,
        missingConsent: can.viewCompliance ? activeIds.filter(id => !validConsent.has(id)).length : 0,
        grants, reportCount: reports.length, reports: reports.filter(r => pendingReport(r.status)), recentAdded: recent.data?.length ?? 0 };
    }),
  });
  const rows = (programmes.data?.programs ?? []).map(p => {
    const enrolled = new Set((programmes.data?.enrollments ?? []).filter(e => e.program_id === p.id && activeIds.includes(e.beneficiary_id)).map(e => e.beneficiary_id));
    const indicators = (programmes.data?.indicators ?? []).filter(i => i.program_ids?.includes(p.id));
    const onTrack = indicators.filter(i => {
      const value = programmes.data?.values.filter(v => v.indicator_id === i.id).sort((a,b) => b.period_end.localeCompare(a.period_end))[0];
      const target = programmes.data?.targets.filter(t => t.indicator_id === i.id).sort((a,b) => b.period_year - a.period_year)[0];
      return classifyAchievement(achievementPercentage(value?.actual_value, target?.target_value ?? i.target_value, i.trend_direction, value?.denominator ?? 1)) === DASHBOARD_RULES.onTrack;
    }).length;
    const nextMilestone = programmes.data?.milestones.filter(m => m.program_id === p.id && m.due_date >= today).sort((a,b) => a.due_date.localeCompare(b.due_date))[0];
    const funding = finance.data ? programmeFunding(p.id, finance.data.donations, finance.data.receipts, finance.data.allocations, finance.data.transactions, finance.data.currency, finance.data.deliveries) : null;
    const cost = (programmes.data?.projects ?? []).filter(j => j.program_id === p.id && (j.sponsorship_required || Number(j.estimated_cost) > 0)).reduce((s,j) => s + Number(j.estimated_cost || 0), 0);
    return { ...p, count: enrolled.size, indicatorCount: indicators.length, onTrack, nextMilestone, funding, required: cost * enrolled.size };
  }).sort((a,b) => b.count - a.count || a.name.localeCompare(b.name));
  return { programmes, finance, work, rows, scope, can, canCreateActivity: hasActionInModule('activities', 'create') };
}
