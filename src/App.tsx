import { Suspense } from "react";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ScopedHomeGate } from "@/components/ScopedHomeGate";
import { AuthProvider } from "./hooks/useAuth";
import { OrganizationProvider } from "./hooks/useOrganization";
import { OfflineSyncProvider } from './hooks/useOfflineSync';
import { ProtectedRoute } from "./components/ProtectedRoute";
import { SuperAdminRoute } from "./components/SuperAdminRoute";
import { SessionManager } from "./components/SessionManager";
import { DashboardLayout } from "./components/DashboardLayout";
import { FeatureFlagGuard } from "./components/FeatureFlagGuard";
import { MotionRoot } from "./components/motion/MotionRoot";
import { lazyWithRetry } from "@/lib/lazyWithRetry";
import { VersionUpdateBanner } from "@/components/VersionUpdateBanner";

// Lazy-loaded pages
const Index = lazyWithRetry(() => import("./pages/Index"));
const Auth = lazyWithRetry(() => import("./pages/Auth"));
const AuthConfirm = lazyWithRetry(() => import("./pages/AuthConfirm"));
const RegisterOrganization = lazyWithRetry(() => import("./pages/RegisterOrganization"));
const ResetPassword = lazyWithRetry(() => import("./pages/ResetPassword"));
const Legal = lazyWithRetry(() => import("./pages/Legal"));
const SuperAdminLogin = lazyWithRetry(() => import("./pages/SuperAdminLogin"));
const NotFound = lazyWithRetry(() => import("./pages/NotFound"));
const Dashboard = lazyWithRetry(() => import("./pages/Dashboard"));
const ProgramsManagement = lazyWithRetry(() => import("./pages/ProgramsManagement"));
const ProgramDashboard = lazyWithRetry(() => import("./pages/ProgramDashboard"));
const ProjectDashboard = lazyWithRetry(() => import("./pages/ProjectDashboard"));
const ProjectReports = lazyWithRetry(() => import("./pages/ProjectReports"));
const ProgramReports = lazyWithRetry(() => import("./pages/ProgramReports"));
const ProjectEligibility = lazyWithRetry(() => import("./pages/ProjectEligibility"));
const BeneficiaryEligibility = lazyWithRetry(() => import("./pages/BeneficiaryEligibility"));
const StaffWorkspace = lazyWithRetry(() => import("./pages/StaffWorkspace"));
const BurnVsImpact = lazyWithRetry(() => import("./pages/BurnVsImpact"));
const AllProjects = lazyWithRetry(() => import("./pages/AllProjects"));
const Activities = lazyWithRetry(() => import("./pages/Activities"));
const ActivityDetail = lazyWithRetry(() => import("./pages/ActivityDetail"));
const Beneficiaries = lazyWithRetry(() => import("./pages/Beneficiaries"));
const BeneficiaryProfile = lazyWithRetry(() => import("./pages/BeneficiaryProfile"));
const DonorManagement = lazyWithRetry(() => import("./pages/DonorManagement"));
const DynamicProgramPage = lazyWithRetry(() => import("./pages/DynamicProgramPage"));
const EntityDataPage = lazyWithRetry(() => import("./pages/EntityDataPage"));
const OrganizationSettings = lazyWithRetry(() => import("./pages/OrganizationSettings"));
const InferaAdminDashboard = lazyWithRetry(() => import("./pages/InferaAdminDashboard"));
const Analytics = lazyWithRetry(() => import("./pages/Analytics"));
const Explore = lazyWithRetry(() => import("./pages/Explore"));
const DataCatalogue = lazyWithRetry(() => import("./pages/DataCatalogue"));
const ExploreDashboards = lazyWithRetry(() => import("./pages/ExploreDashboards"));
const RoleManagement = lazyWithRetry(() => import("./pages/RoleManagement"));
const AllocationEngine = lazyWithRetry(() => import("./pages/AllocationEngine"));
const DonationsInbox = lazyWithRetry(() => import("./pages/DonationsInbox"));
const GrantDiscovery = lazyWithRetry(() => import("./pages/GrantDiscovery"));
const HRManagement = lazyWithRetry(() => import("./pages/HRManagement"));
const AutomationEngine = lazyWithRetry(() => import("./pages/AutomationEngine"));
const CommunicationsHub = lazyWithRetry(() => import("./pages/CommunicationsHub"));
const AIInsights = lazyWithRetry(() => import("./pages/AIInsights"));
const DocumentManagement = lazyWithRetry(() => import("./pages/DocumentManagement"));
const ComplianceGovernance = lazyWithRetry(() => import("./pages/ComplianceGovernance"));
const BoardReporting = lazyWithRetry(() => import("./pages/BoardReporting"));

const BranchManagement = lazyWithRetry(() => import("./pages/BranchManagement"));
const PartnerCollaboration = lazyWithRetry(() => import("./pages/PartnerCollaboration"));
const RiskIntelligence = lazyWithRetry(() => import("./pages/RiskIntelligence"));
const FieldMode = lazyWithRetry(() => import("./pages/FieldMode"));
const DonorAuth = lazyWithRetry(() => import("./pages/DonorAuth"));
const DonorPortal = lazyWithRetry(() => import("./pages/DonorPortal"));
const DonorAcceptInvite = lazyWithRetry(() => import("./pages/DonorAcceptInvite"));
const BoardPortal = lazyWithRetry(() => import("./pages/BoardPortal"));
const HouseholdProfile = lazyWithRetry(() => import("./pages/HouseholdProfile"));
const Households = lazyWithRetry(() => import("./pages/Households"));
const WaitlistManagement = lazyWithRetry(() => import("./pages/WaitlistManagement"));
const Alumni = lazyWithRetry(() => import("./pages/Alumni"));

const Distributions = lazyWithRetry(() => import("./pages/Distributions"));
const SponsorshipPackages = lazyWithRetry(() => import("./pages/SponsorshipPackages"));
const ConsentOverview = lazyWithRetry(() => import("./pages/ConsentOverview"));
const VisitManagement = lazyWithRetry(() => import("./pages/VisitManagement"));

// Sprint 2 pages
const ComplaintIntake = lazyWithRetry(() => import("./pages/ComplaintIntake"));
const ComplaintManagement = lazyWithRetry(() => import("./pages/ComplaintManagement"));
const WhistleblowerForm = lazyWithRetry(() => import("./pages/WhistleblowerForm"));
const SharedProfile = lazyWithRetry(() => import("./pages/SharedProfile"));
const WhistleblowerManagement = lazyWithRetry(() => import("./pages/WhistleblowerManagement"));
const SafeguardingDashboard = lazyWithRetry(() => import("./pages/SafeguardingDashboard"));
const DeduplicationReview = lazyWithRetry(() => import("./pages/DeduplicationReview"));

// Sprint 3 pages

// Sprint 4 pages
const LessonsLearned = lazyWithRetry(() => import("./pages/LessonsLearned"));
const ImpactStories = lazyWithRetry(() => import("./pages/ImpactStories"));
const MECalendar = lazyWithRetry(() => import("./pages/MECalendar"));
const Setup2FA = lazyWithRetry(() => import("./pages/Setup2FA"));
const OrgSetupWizard = lazyWithRetry(() => import("./pages/OrgSetupWizard"));

// Sprint 6 pages
const MapView = lazyWithRetry(() => import("./pages/MapView"));
const MEConsolidated = lazyWithRetry(() => import("./pages/MEConsolidated"));
const IndicatorManagement = lazyWithRetry(() => import("./pages/IndicatorManagement"));
const IndicatorDetail = lazyWithRetry(() => import("./pages/IndicatorDetail"));
const FormBuilderList = lazyWithRetry(() => import("./pages/FormBuilderList"));
const FormBuilderEditor = lazyWithRetry(() => import("./pages/FormBuilderEditor"));
const CaseManagement = lazyWithRetry(() => import("./pages/CaseManagement"));
const CaseDetail = lazyWithRetry(() => import("./pages/CaseDetail"));
const WorkTasks = lazyWithRetry(() => import("./pages/WorkTasks"));
const DataQualityDashboard = lazyWithRetry(() => import("./pages/DataQualityDashboard"));
const ReportAssembly = lazyWithRetry(() => import("./pages/ReportAssembly"));
const StakeholderAccessManagement = lazyWithRetry(() => import("./pages/StakeholderAccessManagement"));
const StakeholderPortal = lazyWithRetry(() => import("./pages/StakeholderPortal"));
const PublicDonationPage = lazyWithRetry(() => import("./pages/PublicDonationPage"));

const queryClient = new QueryClient();

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary" />
    </div>
  );
}

function LazyRoute({ children }: { children: React.ReactNode }) {
  return (
    <ErrorBoundary>
      <Suspense fallback={<PageLoader />}>{children}</Suspense>
    </ErrorBoundary>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <OrganizationProvider>
        <OfflineSyncProvider>
        <SessionManager>
          <TooltipProvider>
          <MotionRoot>
          <VersionUpdateBanner />
          <div className="min-h-screen bg-gradient-to-br from-background via-background to-secondary/10">
          <Toaster />
          <Sonner />
          <BrowserRouter>
          <Routes>
            <Route path="/" element={<LazyRoute><Index /></LazyRoute>} />
            <Route path="/auth" element={<LazyRoute><Auth /></LazyRoute>} />
            <Route path="/auth/confirm" element={<LazyRoute><AuthConfirm /></LazyRoute>} />
            <Route path="/auth/callback" element={<LazyRoute><AuthConfirm /></LazyRoute>} />
            <Route path="/register-organization" element={<LazyRoute><RegisterOrganization /></LazyRoute>} />
            <Route path="/reset-password" element={<LazyRoute><ResetPassword /></LazyRoute>} />
            <Route path="/privacy" element={<LazyRoute><Legal /></LazyRoute>} />
            <Route path="/terms" element={<LazyRoute><Legal /></LazyRoute>} />
            <Route path="/super-admin" element={<LazyRoute><SuperAdminLogin /></LazyRoute>} />

            {/* Public intake forms (no auth) */}
            <Route path="/feedback/:orgSlug" element={<LazyRoute><ComplaintIntake /></LazyRoute>} />
            <Route path="/shared/profile/:token" element={<LazyRoute><SharedProfile /></LazyRoute>} />
            <Route path="/report/:orgSlug" element={<LazyRoute><WhistleblowerForm /></LazyRoute>} />
            <Route path="/stakeholder/:token" element={<LazyRoute><StakeholderPortal /></LazyRoute>} />
            <Route path="/give/:orgSlug/:campaignSlug" element={<LazyRoute><PublicDonationPage /></LazyRoute>} />

            <Route path="/dashboard" element={
              <ProtectedRoute><ScopedHomeGate><DashboardLayout><LazyRoute><Dashboard /></LazyRoute></DashboardLayout></ScopedHomeGate></ProtectedRoute>
            } />
            <Route path="/programs-management" element={
              <ProtectedRoute requirePermission={{ module: 'programs', action: 'view', resource: 'programs' }}>
                <DashboardLayout><LazyRoute><ProgramsManagement /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/programs/portfolio" element={<Navigate to="/programs-management?tab=portfolio" replace />} />
            <Route path="/entities/:slug" element={
              <ProtectedRoute><DashboardLayout><LazyRoute><EntityDataPage /></LazyRoute></DashboardLayout></ProtectedRoute>
            } />
            <Route path="/beneficiaries" element={
              <ProtectedRoute requirePermission={{ module: 'beneficiaries', action: 'view', resource: 'beneficiaries' }}>
                <DashboardLayout><LazyRoute><Beneficiaries /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/donors" element={
              <ProtectedRoute requirePermission={{ module: 'donors', action: 'view', resource: 'donors' }}>
                <DashboardLayout><LazyRoute><DonorManagement /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/beneficiaries/:id" element={
              <ProtectedRoute requirePermission={{ module: 'beneficiaries', action: 'view', resource: 'beneficiaries' }}>
                <DashboardLayout><LazyRoute><BeneficiaryProfile /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/households" element={
              <ProtectedRoute requirePermission={{ module: 'beneficiaries', action: 'view', resource: 'beneficiaries' }}>
                <DashboardLayout><LazyRoute><Households /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/households/:householdId" element={
              <ProtectedRoute requirePermission={{ module: 'beneficiaries', action: 'view', resource: 'beneficiaries' }}>
                <DashboardLayout><LazyRoute><HouseholdProfile /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/waitlist" element={
              <ProtectedRoute requirePermission={{ module: 'beneficiaries', action: 'view', resource: 'beneficiaries' }}>
                <DashboardLayout><LazyRoute><WaitlistManagement /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/alumni" element={
              <ProtectedRoute requirePermission={{ module: 'beneficiaries', action: 'view', resource: 'beneficiaries' }}>
                <DashboardLayout><LazyRoute><Alumni /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />

            <Route path="/sponsorship-packages" element={
              <ProtectedRoute requirePermission={{ module: 'beneficiaries', action: 'view', resource: 'beneficiaries' }}>
                <DashboardLayout><LazyRoute><SponsorshipPackages /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/governance/consent" element={
              <ProtectedRoute>
                <DashboardLayout><LazyRoute><ConsentOverview /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/staff/visits" element={
              <ProtectedRoute>
                <DashboardLayout><LazyRoute><VisitManagement /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/programs/dynamic/:programId" element={
              <ProtectedRoute requirePermission={{ module: 'programs', action: 'view', resource: 'programs' }}>
                <DashboardLayout><LazyRoute><DynamicProgramPage /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/programs/dashboard/:programId" element={
              <ProtectedRoute requirePermission={{ module: 'programs', action: 'view', resource: 'programs' }}>
                <DashboardLayout><LazyRoute><ProgramDashboard /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/projects/dashboard/:projectId" element={
              <ProtectedRoute requirePermission={{ module: 'programs', action: 'view', resource: 'programs' }}>
                <DashboardLayout><LazyRoute><ProjectDashboard /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/projects/:projectId/reports" element={
              <ProtectedRoute requirePermission={{ module: 'programs', action: 'view', resource: 'programs' }}>
                <DashboardLayout><LazyRoute><ProjectReports /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/programs/:programId/reports" element={
              <ProtectedRoute requirePermission={{ module: 'programs', action: 'view', resource: 'programs' }}>
                <DashboardLayout><LazyRoute><ProgramReports /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/projects/:projectId/eligibility" element={
              <ProtectedRoute requirePermission={{ module: 'programs', action: 'view', resource: 'programs' }}>
                <DashboardLayout><LazyRoute><ProjectEligibility /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/beneficiaries/:id/eligibility" element={
              <ProtectedRoute requirePermission={{ module: 'beneficiaries', action: 'view', resource: 'beneficiaries' }}>
                <DashboardLayout><LazyRoute><BeneficiaryEligibility /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/workspace" element={
              <ProtectedRoute><DashboardLayout><LazyRoute><StaffWorkspace /></LazyRoute></DashboardLayout></ProtectedRoute>
            } />
            <Route path="/workspace/lead" element={<Navigate to="/workspace" replace />} />
            <Route path="/workspace/program" element={<Navigate to="/workspace" replace />} />
            <Route path="/my-project" element={<Navigate to="/workspace" replace />} />
            <Route path="/intelligence/burn-vs-impact" element={
              <ProtectedRoute><DashboardLayout><LazyRoute><BurnVsImpact /></LazyRoute></DashboardLayout></ProtectedRoute>
            } />
            <Route path="/projects" element={
              <ProtectedRoute requirePermission={{ module: 'programs', action: 'view', resource: 'programs' }}>
                <DashboardLayout><LazyRoute><AllProjects /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/activities" element={
              <ProtectedRoute requirePermission={{ module: 'programs', action: 'view', resource: 'programs' }}>
                <DashboardLayout><LazyRoute><Activities /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/activities/:id" element={
              <ProtectedRoute requirePermission={{ module: 'programs', action: 'view', resource: 'programs' }}>
                <DashboardLayout><LazyRoute><ActivityDetail /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/workplans" element={
              <Navigate to="/projects?view=workplan" replace />
            } />
            <Route path="/portfolio" element={<Navigate to="/programs-management" replace />} />
            <Route path="/financial" element={<Navigate to="/donors" replace />} />
            <Route path="/funding/intelligence" element={<Navigate to="/donors" replace />} />
            <Route path="/funding/allocation-engine" element={
              <ProtectedRoute requirePermission={{ module: 'financial', action: 'view', resource: 'financials' }}>
                <DashboardLayout><LazyRoute><AllocationEngine /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/funding/donations-inbox" element={
              <ProtectedRoute requirePermission={{ module: 'financial', action: 'view', resource: 'financials' }}>
                <DashboardLayout><LazyRoute><DonationsInbox /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/ai/grants" element={
              <ProtectedRoute>
                <DashboardLayout><LazyRoute><GrantDiscovery /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/me-suite" element={<Navigate to="/me" replace />} />
            <Route path="/me" element={
              <ProtectedRoute requirePermission={{ module: 'me', action: 'view', resource: 'me' }}>
                <DashboardLayout><LazyRoute><MEConsolidated /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/indicators" element={<Navigate to="/me?tab=indicators" replace />} />
            <Route path="/me/indicators" element={
              <ProtectedRoute requirePermission={{ module: 'me', action: 'view', resource: 'me' }}>
                <DashboardLayout><LazyRoute><IndicatorManagement /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/indicators/:id" element={
              <ProtectedRoute requirePermission={{ module: 'me', action: 'view', resource: 'me' }}>
                <DashboardLayout><LazyRoute><IndicatorDetail /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/me/forms" element={<Navigate to="/me?tab=forms" replace />} />
            <Route path="/me/forms/:id" element={
              <ProtectedRoute requirePermission={{ module: 'me', action: 'view', resource: 'me' }}>
                <DashboardLayout><LazyRoute><FormBuilderEditor /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/cases" element={
              <ProtectedRoute requirePermission={{ module: 'cases', action: 'view', resource: 'cases' }}>
                <DashboardLayout><LazyRoute><CaseManagement /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/cases/:id" element={
              <ProtectedRoute requirePermission={{ module: 'cases', action: 'view', resource: 'cases' }}>
                <DashboardLayout><LazyRoute><CaseDetail /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/tasks" element={
              <ProtectedRoute requirePermission={{ module: 'tasks', action: 'view', resource: 'tasks' }}>
                <DashboardLayout><LazyRoute><WorkTasks /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/me/data-quality" element={
              <ProtectedRoute requirePermission={{ module: 'me', action: 'view', resource: 'me' }}>
                <DashboardLayout><LazyRoute><DataQualityDashboard /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/me/reports" element={
              <ProtectedRoute requirePermission={{ module: 'me', action: 'view', resource: 'me' }}>
                <DashboardLayout><LazyRoute><ReportAssembly /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/me/stakeholders" element={
              <ProtectedRoute requirePermission={{ module: 'me', action: 'view', resource: 'me' }}>
                <DashboardLayout><LazyRoute><StakeholderAccessManagement /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/hr" element={
              <ProtectedRoute requirePermission={{ module: 'hr', action: 'view', resource: 'staff' }}>
                <DashboardLayout><LazyRoute><HRManagement /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />

            {/* Feature-flagged routes */}
            <Route path="/automation" element={
              <ProtectedRoute requirePermission={{ module: 'automation', action: 'view', resource: 'automation' }}>
                <FeatureFlagGuard flag="automation" moduleName="Automation Engine">
                  <DashboardLayout><LazyRoute><AutomationEngine /></LazyRoute></DashboardLayout>
                </FeatureFlagGuard>
              </ProtectedRoute>
            } />
            <Route path="/ai-insights" element={
              <ProtectedRoute requirePermission={{ module: 'ai', action: 'view', resource: 'insights' }}>
                <FeatureFlagGuard flag="ai_insights" moduleName="AI Insights">
                  <DashboardLayout><LazyRoute><AIInsights /></LazyRoute></DashboardLayout>
                </FeatureFlagGuard>
              </ProtectedRoute>
            } />
            <Route path="/field-mode" element={
              <ProtectedRoute>
                <FeatureFlagGuard flag="field_mode" moduleName="Field Mode">
                  <LazyRoute><FieldMode /></LazyRoute>
                </FeatureFlagGuard>
              </ProtectedRoute>
            } />
            <Route path="/branches" element={
              <ProtectedRoute requirePermission={{ module: 'branches', action: 'view', resource: 'branches' }}>
                <FeatureFlagGuard flag="multi_branch" moduleName="Branch Management">
                  <DashboardLayout><LazyRoute><BranchManagement /></LazyRoute></DashboardLayout>
                </FeatureFlagGuard>
              </ProtectedRoute>
            } />

            <Route path="/communications" element={
              <ProtectedRoute requirePermission={{ module: 'communications', action: 'view', resource: 'communications' }}>
                <DashboardLayout><LazyRoute><CommunicationsHub /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/document-management" element={
              <ProtectedRoute requirePermission={{ module: 'documents', action: 'view', resource: 'documents' }}>
                <DashboardLayout><LazyRoute><DocumentManagement /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/compliance" element={
              <ProtectedRoute requirePermission={{ module: 'compliance', action: 'view', resource: 'compliance' }}>
                <DashboardLayout><LazyRoute><ComplianceGovernance /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/board-reporting" element={
              <ProtectedRoute requirePermission={{ module: 'board', action: 'view', resource: 'reports' }}>
                <DashboardLayout><LazyRoute><BoardReporting /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/volunteers" element={<Navigate to="/hr" replace />} />
            <Route path="/people" element={<Navigate to="/hr" replace />} />
            <Route path="/partners" element={
              <ProtectedRoute requirePermission={{ module: 'partners', action: 'view', resource: 'partners' }}>
                <DashboardLayout><LazyRoute><PartnerCollaboration /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/risk-intelligence" element={
              <ProtectedRoute requirePermission={{ module: 'risk', action: 'view', resource: 'risk' }}>
                <DashboardLayout><LazyRoute><RiskIntelligence /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/reports-analytics" element={<Navigate to="/analytics" replace />} />
            <Route path="/explore" element={<ProtectedRoute><DashboardLayout><LazyRoute><Explore /></LazyRoute></DashboardLayout></ProtectedRoute>} />
            <Route path="/data-catalogue" element={<ProtectedRoute><DashboardLayout><LazyRoute><DataCatalogue /></LazyRoute></DashboardLayout></ProtectedRoute>} />
            <Route path="/dashboards" element={<ProtectedRoute><DashboardLayout><LazyRoute><ExploreDashboards /></LazyRoute></DashboardLayout></ProtectedRoute>} />
            <Route path="/dashboards/:dashboardId" element={<ProtectedRoute><DashboardLayout><LazyRoute><ExploreDashboards /></LazyRoute></DashboardLayout></ProtectedRoute>} />
            <Route path="/analytics" element={
              <ProtectedRoute>
                <DashboardLayout><LazyRoute><Analytics /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/role-management" element={
              <ProtectedRoute requirePermission={{ module: 'users', action: 'manage', resource: 'roles' }}>
                <DashboardLayout><LazyRoute><RoleManagement /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/organization-settings" element={
              <ProtectedRoute requirePermission={{ module: 'settings', action: 'manage', resource: 'org_settings' }}>
                <DashboardLayout><LazyRoute><OrganizationSettings /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />

            {/* Accountability routes */}
            <Route path="/complaints" element={
              <ProtectedRoute requirePermission={{ module: 'accountability', action: 'view', resource: 'accountability' }}>
                <DashboardLayout><LazyRoute><ComplaintManagement /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/safeguarding" element={
              <ProtectedRoute requirePermission={{ module: 'accountability', action: 'view', resource: 'safeguarding' }}>
                <DashboardLayout><LazyRoute><SafeguardingDashboard /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/whistleblower" element={
              <Navigate to="/safeguarding?tab=whistleblower" replace />
            } />
            <Route path="/deduplication" element={
              <ProtectedRoute requirePermission={{ module: 'beneficiaries', action: 'view', resource: 'beneficiaries' }}>
                <LazyRoute><DeduplicationReview /></LazyRoute>
              </ProtectedRoute>
            } />

            <Route path="/distributions" element={
              <ProtectedRoute requirePermission={{ module: 'beneficiaries', action: 'view', resource: 'beneficiaries' }}>
                <DashboardLayout><LazyRoute><Distributions /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/cash-transfers" element={<Navigate to="/distributions" replace />} />
            <Route path="/expense-claims" element={<Navigate to="/tasks" replace />} />

            {/* Sprint 4 routes */}
            <Route path="/lessons-learned" element={
              <ProtectedRoute requirePermission={{ module: 'programs', action: 'view', resource: 'programs' }}>
                <DashboardLayout><LazyRoute><LessonsLearned /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/impact-stories" element={
              <ProtectedRoute requirePermission={{ module: 'programs', action: 'view', resource: 'programs' }}>
                <DashboardLayout><LazyRoute><ImpactStories /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/me-calendar" element={<Navigate to="/me?tab=data-collection" replace />} />
            <Route path="/setup-2fa" element={<LazyRoute><Setup2FA /></LazyRoute>} />
            <Route path="/setup/wizard" element={
              <ProtectedRoute><LazyRoute><OrgSetupWizard /></LazyRoute></ProtectedRoute>
            } />

            {/* Sprint 6 routes */}
            <Route path="/map" element={
              <ProtectedRoute requirePermission={{ module: 'programs', action: 'view', resource: 'programs' }}>
                <DashboardLayout><LazyRoute><MapView /></LazyRoute></DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/procurement" element={<Navigate to="/dashboard" replace />} />

            <Route path="/admin/infera" element={
              <SuperAdminRoute><LazyRoute><InferaAdminDashboard /></LazyRoute></SuperAdminRoute>
            } />
            {/* Donor Portal */}
            <Route path="/donor/login" element={<LazyRoute><DonorAuth /></LazyRoute>} />
            <Route path="/donor/dashboard" element={<LazyRoute><DonorPortal /></LazyRoute>} />
            <Route path="/donor/accept" element={<LazyRoute><DonorAcceptInvite /></LazyRoute>} />
            {/* Board Portal */}
            <Route path="/board-portal" element={<LazyRoute><BoardPortal /></LazyRoute>} />
            {/* Catch-all */}
            <Route path="*" element={<LazyRoute><NotFound /></LazyRoute>} />
          </Routes>
        </BrowserRouter>
        </div>
          </MotionRoot>
          </TooltipProvider>
        </SessionManager>
        </OfflineSyncProvider>
      </OrganizationProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
