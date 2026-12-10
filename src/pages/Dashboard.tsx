import { Link, useNavigate } from 'react-router-dom';
import { Plus, Users, HandCoins, Layers3, CheckSquare, ArrowUpRight, AlertTriangle, CalendarDays } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { PageHeroHeader } from '@/components/PageHeroHeader';
import { FoldSection } from '@/components/FoldSection';
import { useAuth } from '@/hooks/useAuth';
import { useOrganization } from '@/hooks/useOrganization';
import { usePermissions } from '@/hooks/usePermissions';
import { useBeneficiaryCounts } from '@/hooks/useBeneficiaryCounts';
import { useAdminDashboard } from '@/hooks/useAdminDashboard';
import { useRealtimeSubscription } from '@/hooks/useRealtimeSubscription';
import { ActivityFeed } from '@/components/dashboard/ActivityFeed';
import { HealthTile, ProgrammeTable, Demographics, DataBar, SectionError } from '@/components/dashboard/DashboardSections';
import { compactMoney, dashboardAttention, DASHBOARD_RULES, groupedFundingActivity } from '@/lib/adminDashboard';
import { money, receivedContribution } from '@/lib/donorMoney';

const Dashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { currentOrganization } = useOrganization();
  const { can } = usePermissions();
  const counts = useBeneficiaryCounts(can.viewBeneficiaries);
  const facts = counts.data;
  const data = useAdminDashboard(facts?.activeRows.map(r => r.id) ?? []);
  const { programmes, finance, work, rows, scope } = data;
  const orgId = currentOrganization?.organization_id;
  useRealtimeSubscription(['beneficiaries', 'beneficiary_services', 'beneficiary_donors', 'donations', 'staff_tasks', 'beneficiary_cases', 'allocations', 'financial_transactions'].map(table => ({ table, orgId, enabled: !!orgId, queryKeys: [['dashboard-beneficiary-facts'], ['admin-dashboard-programmes'], ['admin-dashboard-finance'], ['admin-dashboard-work']] })));
  const now = new Date();
  const today = now.toISOString().slice(0,10);
  const inDays = (days: number) => new Date(now.getTime() + days * 86400000).toISOString().slice(0,10);
  const currency = finance.data?.currency ?? 'KES';
  const received = finance.data?.received ?? 0;
  const required = rows.reduce((s,r) => s + r.required,0);
  const coverage = required > 0 && !finance.isError && !programmes.isError ? Math.min(100, received / required * 100) : null;
  const milestones = programmes.data?.milestones ?? [];
  const overdueMilestones = milestones.filter(m => m.due_date && m.due_date < today).length;
  const reports = work.data?.reports ?? [];
  const signals = dashboardAttention({ overdueTasks: work.data?.overdueTasks ?? 0, overdueMilestones,
    reportsDue: reports.filter(r => r.due_date && r.due_date <= inDays(DASHBOARD_RULES.reportDays)).length,
    complaints: work.data?.complaints ?? 0, safeguarding: work.data?.safeguarding ?? 0,
    withoutDob: facts?.withoutDob ?? 0, duplicates: work.data?.duplicates ?? 0, missingConsent: work.data?.missingConsent ?? 0,
    indicatorCount: programmes.data?.indicators.length ?? 0, required, received, currency,
    manageIndicators: can.manageIndicators && programmes.isSuccess, editBeneficiaries: can.editBeneficiaries,
    viewFinancials: can.viewFinancials && finance.isSuccess && programmes.isSuccess && !finance.data?.unavailable.length,
    viewQuality: can.viewME || can.viewCompliance });
  const loading = counts.isLoading || programmes.isLoading || finance.isLoading || work.isLoading || scope.isLoading;
  const errors = counts.isError || programmes.isError || finance.isError || work.isError || scope.isError;
  const setup = [
    ...(can.createPrograms && programmes.isSuccess && !rows.length ? [{ title: 'Create your first programme', href: '/programs-management' }] : []),
    ...(can.manageIndicators && programmes.isSuccess && !programmes.data.indicators.length ? [{ title: 'Define indicators for your programmes', href: '/me' }] : []),
    ...(can.manageFinancials && work.isSuccess && !work.data.grants.length ? [{ title: 'Record your first grant', href: '/financial-suite' }] : []),
    ...(can.generateReports && work.isSuccess && !work.data.reportCount ? [{ title: 'Set report deadlines', href: '/program-reports' }] : []),
    ...(can.editBeneficiaries && facts?.withoutDob ? [{ title: `Add dates of birth for ${facts.withoutDob} beneficiaries`, href: '/me/data-quality' }] : []),
  ];
  const comingUp = [
    ...milestones.filter(m => m.due_date >= today && m.due_date <= inDays(30)).map(m => ({ id: `m-${m.id}`, title: m.title, date: m.due_date, kind: 'Milestone', href: m.project_id ? `/projects/dashboard/${m.project_id}` : `/programs/dashboard/${m.program_id}` })),
    ...reports.filter(r => r.due_date >= today && r.due_date <= inDays(30)).map(r => ({ id: `r-${r.id}`, title: r.report_title, date: r.due_date, kind: 'Report', href: '/program-reports' })),
    ...(work.data?.grants ?? []).flatMap(g => [{ date: g.application_deadline, kind: 'Grant application' }, { date: g.end_date, kind: 'Grant ends' }].filter(d => d.date >= today && d.date <= inDays(30)).map(d => ({ id: `g-${g.id}-${d.kind}`, title: g.grant_name, date: d.date, kind: d.kind, href: '/financial-suite' }))),
  ].sort((a,b) => a.date.localeCompare(b.date));
  const activityDonations = finance.data?.donations.filter(d => (d.completed_at ?? d.created_at).slice(0,10) >= inDays(-7)) ?? [];
  const activityReceipts = finance.data?.receipts.filter(r => (r.donation_date ?? r.created_at).slice(0,10) >= inDays(-7)) ?? [];
  // De-duplicate using all received donations before the period filter, so an old linked donation is never repeated as a new receipt.
  const receivedDonationIds = new Set(finance.data?.donations.filter(receivedContribution).map(d => d.id));
  const recentReceipts = activityReceipts.filter(r => !r.donation_id || !receivedDonationIds.has(r.donation_id));
  const recentCount = groupedFundingActivity(activityDonations, recentReceipts).reduce((s,g) => s + g.count,0) + (work.data?.recentAdded ?? 0);
  const firstName = String(user?.user_metadata?.full_name ?? user?.email?.split('@')[0] ?? 'there').split(' ')[0];
  const greeting = now.getHours() < 12 ? 'Good morning' : now.getHours() < 17 ? 'Good afternoon' : 'Good evening';
  const statusLine = loading ? 'Loading your organisation overview…' : errors ? 'Some figures could not be loaded. Retry the affected section below.' : [can.viewBeneficiaries ? `${facts?.active.toLocaleString() ?? 0} active beneficiaries` : '', can.viewPrograms ? `across ${rows.length} programmes` : '', coverage !== null && can.viewFinancials ? `sponsorship ${coverage.toFixed(1)}% covered` : '', `${signals.length} ${signals.length === 1 ? 'thing needs' : 'things need'} you`].filter(Boolean).join(' · ');
  return <main className="min-h-screen min-w-0 bg-background p-4 pb-24 md:p-6 md:pb-8">
    <PageHeroHeader title={`${greeting}, ${firstName}`} description={now.toLocaleDateString('en-KE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
      primaryAction={data.canCreateActivity ? <Button onClick={() => navigate('/activities')}><Plus className="h-4 w-4" />New activity</Button> : undefined}
      actions={can.exportReports ? <Button variant="ghost" onClick={() => navigate('/analytics')}>Export report</Button> : undefined}>
      <p className="text-sm text-muted-foreground tabular-nums">{statusLine}</p>
      {scope.data && scope.data.scope !== 'organization' && <p className="text-xs text-muted-foreground">{scope.data.names.length ? `Showing only your assigned ${scope.data.scope === 'program' ? 'programmes' : 'projects'}: ${scope.data.names.join(', ')}` : 'No active assignments. No organisation-wide records are shown.'}</p>}
    </PageHeroHeader>
    <section className="mb-6 border-y py-4" aria-labelledby="needs-you"><div className="mb-2 flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-warning" /><h2 id="needs-you" className="text-base font-semibold">Needs you</h2>{!loading && <span className="text-xs tabular-nums text-muted-foreground">{signals.length}</span>}</div>
      {loading ? <div className="space-y-2"><Skeleton className="h-8 w-full" /><Skeleton className="h-8 w-4/5" /></div> : <><ul className="divide-y">{signals.map(s => <li key={s.id}><Link to={s.href} className="group flex items-center justify-between gap-3 py-2.5 text-sm hover:text-primary"><span className="flex min-w-0 items-center gap-3"><span className={`w-9 shrink-0 text-right font-medium tabular-nums ${s.danger ? 'text-destructive' : 'text-warning'}`}>{s.count}</span><span>{s.title}</span></span><ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" /></Link></li>)}</ul>{!signals.length && !errors && <p className="text-sm text-muted-foreground">Nothing needs you right now.</p>}{errors && <p className="mt-2 text-xs text-destructive">Some attention sources are unavailable; this is not an all-clear.</p>}</>}
    </section>
    {scope.isError && <SectionError label="your assigned scope" retry={() => { void scope.refetch(); }} />}
    <div className="mb-8 grid grid-cols-2 gap-3 xl:grid-cols-4">
      {can.viewBeneficiaries && <HealthTile label="Active beneficiaries" icon={Users} loading={counts.isLoading} error={counts.isError} retry={() => { void counts.refetch(); }} detail={<><span>+{facts?.newThisMonth ?? 0} this month</span>{facts && <div className="mt-2 flex h-5 items-end gap-1" aria-label="New beneficiary records over six months">{facts.spark.map(p => <div key={p.month} title={`${p.month}: ${p.count}`} className="flex-1 rounded-sm bg-primary/60" style={{ height: `${Math.max(5,p.count / Math.max(...facts.spark.map(v => v.count),1) * 100)}%` }} />)}</div>}</>}>{facts?.active.toLocaleString()}</HealthTile>}
      {can.viewFinancials && (required > 0 || finance.isLoading || finance.isError) && <HealthTile label="Sponsorship coverage" icon={HandCoins} loading={finance.isLoading || programmes.isLoading || counts.isLoading} error={finance.isError || programmes.isError} retry={() => { void finance.refetch(); void programmes.refetch(); }} detail={<><p title={`${money(received,currency)} received / ${money(required,currency)} required`}>{compactMoney(received,currency)} / {compactMoney(required,currency)}</p><div className="mt-2"><DataBar value={received} max={required} /></div>{!!finance.data?.unavailable.length && <p className="mt-2 text-warning">Excludes {finance.data.unavailable.join(', ')}: recorded FX unavailable</p>}</>}>{coverage === null ? '—' : `${coverage.toFixed(1)}%`}</HealthTile>}
      {can.viewPrograms && (rows.length > 0 || programmes.isLoading || programmes.isError) && <HealthTile label="Programmes & projects" icon={Layers3} loading={programmes.isLoading} error={programmes.isError} retry={() => { void programmes.refetch(); }} detail="In your current access scope"><span className="text-lg">{rows.length} programmes<br />{programmes.data?.projects.length ?? 0} projects</span></HealthTile>}
      {(can.viewTasks || can.viewCases) && ((work.data?.openTasks ?? 0) + (work.data?.openCases ?? 0) > 0 || work.isLoading || work.isError) && <HealthTile label="Open work" icon={CheckSquare} loading={work.isLoading} error={work.isError} retry={() => { void work.refetch(); }} detail={<><span>{work.data?.openTasks ?? 0} tasks · {work.data?.openCases ?? 0} cases</span>{!!work.data?.overdueTasks && <Link to="/tasks" className="mt-1 block text-warning">{work.data.overdueTasks} overdue</Link>}</>}>{(work.data?.openTasks ?? 0) + (work.data?.openCases ?? 0)}</HealthTile>}
    </div>
    <div className={`mb-8 grid min-w-0 gap-8 ${can.viewBeneficiaries && facts?.active ? 'xl:grid-cols-[minmax(0,3fr)_minmax(250px,1fr)]' : ''}`}>
      {can.viewPrograms && <ProgrammeTable rows={rows} currency={currency} financeVisible={can.viewFinancials && finance.isSuccess} beneficiariesVisible={can.viewBeneficiaries} indicatorsVisible={can.viewME || can.manageIndicators} loading={programmes.isLoading || counts.isLoading} error={programmes.isError} retry={() => { void programmes.refetch(); }} />}
      {can.viewBeneficiaries && (counts.isError ? <SectionError label="demographics" retry={() => { void counts.refetch(); }} /> : counts.isLoading ? <Skeleton className="h-64 w-full" /> : facts && facts.active > 0 ? <Demographics facts={facts} canFixDob={can.editBeneficiaries && can.viewME} /> : null)}
    </div>
    {finance.isError && <div className="mb-4"><SectionError label="funding" retry={() => { void finance.refetch(); }} /></div>}
    {work.isError ? <SectionError label="work, deadlines and recent activity" retry={() => { void work.refetch(); }} /> : work.isLoading ? <Skeleton className="mb-4 h-12 w-full" /> : comingUp.length > 0 && <FoldSection id="dashboard-coming-up" title="Coming up" icon={CalendarDays} summary={`${comingUp.length} in the next 30 days`}><ul className="divide-y">{comingUp.map(item => <li key={item.id}><Link to={item.href} className="flex items-center justify-between gap-3 py-3 text-sm hover:text-primary"><span><span className="mr-2 text-xs text-muted-foreground">{item.kind}</span>{item.title}</span><span className="shrink-0 text-xs tabular-nums text-muted-foreground">{new Date(`${item.date}T12:00:00`).toLocaleDateString('en-KE', { day: 'numeric', month: 'short' })}</span></Link></li>)}</ul></FoldSection>}
    {recentCount > 0 && <FoldSection id="dashboard-recent-activity" title="Recent activity" summary={`${recentCount} events this week`}><ActivityFeed donations={activityDonations} receipts={recentReceipts} recentAdded={work.data?.recentAdded} /></FoldSection>}
    {!loading && setup.length > 0 && <section className="mt-6 border-t pt-5"><h2 className="mb-3 text-base font-semibold">Get set up</h2><ul className="grid gap-x-8 sm:grid-cols-2">{setup.map(item => <li key={item.title}><Link to={item.href} className="flex items-center gap-3 py-2.5 text-sm hover:text-primary"><span className="h-4 w-4 shrink-0 rounded-sm border border-muted-foreground/40" /><span>{item.title}</span><ArrowUpRight className="ml-auto h-3.5 w-3.5 text-muted-foreground" /></Link></li>)}</ul></section>}
    {data.canCreateActivity && <Button size="icon" aria-label="New activity" onClick={() => navigate('/activities')} className="fixed bottom-20 right-5 z-header h-12 w-12 rounded-full shadow-lg md:hidden"><Plus className="h-5 w-5" /></Button>}
  </main>;
};
export default Dashboard;
