import { useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useDonorPortal } from '@/hooks/useDonorPortal';
import { format, differenceInYears } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import {
  Heart, Users, FileText, Download, GraduationCap, MapPin,
  Calendar, LogOut, User, ChevronRight, School, Building2,
  BookOpen, TrendingUp, Eye, ArrowLeft, ShieldAlert, Wallet, Sparkles,
  Search, X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from 'sonner';
import { CurrencySelector } from '@/components/donor-portal/CurrencySelector';
import { DonorAllocationsTab } from '@/components/donor-portal/DonorAllocationsTab';
import { DonorImpactStoriesTab } from '@/components/donor-portal/DonorImpactStoriesTab';
import { DonorNeedsBreakdown } from '@/components/donor-portal/DonorNeedsBreakdown';
import { DonorImpactFeed } from '@/components/donor-portal/DonorImpactFeed';
import { DonorMoneyFlow } from '@/components/donor-portal/DonorMoneyFlow';
import { DonorReportsTab } from '@/components/donor-portal/DonorReportsTab';
import { DonorVisitRequestsTab } from '@/components/donor-portal/DonorVisitRequestsTab';
import { useDonorFx, FX_DISCLOSURE } from '@/hooks/useDonorFx';
import { FxAmount } from '@/components/donor-portal/FxAmount';
import { DonorProgrammesTab } from '@/components/donor-portal/DonorProgrammesTab';
import { DonorPortrait } from '@/components/donor-portal/DonorPortrait';
import { SponsorBeneficiaryDetail } from '@/components/donor-portal/SponsorBeneficiaryDetail';
import { UpcomingMilestones } from '@/components/donor-portal/UpcomingMilestones';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { Skeleton } from '@/components/ui/skeleton';
import { money } from '@/lib/donorMoney';
import { DonorFinancialSummary } from '@/components/donor-portal/DonorFinancialSummary';
import { DonorTeamPanel } from '@/components/donor-portal/DonorTeamPanel';
import { DONOR_ACTIVITY } from '@/lib/donorTeam';
import { useEffect } from 'react';
import { InstitutionDashboard } from '@/components/donor-portal/InstitutionDashboard';
import { isInstitutionalDonor, OVERVIEW_TAB } from '@/lib/donorOverview';

const CHILDREN_PAGE_SIZE = 24;

export default function DonorPortal() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const {
    donorAccount, access, logActivity, sponsoredBeneficiaries, donorDocuments,
    fetchBeneficiaryAcademics, fetchBeneficiaryProgression,
    getDocumentDownloadUrl, isLoading, documentsLoading, isDonor,
    donorAllocations, lastUpdatedAt, refetchAll,
    programmes, enrollments, totals, currency, sharedBeneficiaryDocuments,
  } = useDonorPortal();
  const fx = useDonorFx(currency);

  const [selectedBeneficiary, setSelectedBeneficiary] = useState<string | null>(null);
  const [academics, setAcademics] = useState<any[]>([]);
  const [progression, setProgression] = useState<any[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'recent'>('name');
  const [programmeFilter, setProgrammeFilter] = useState<string | null>(null);
  const [tab, setTab] = useState('');
  const [page, setPage] = useState(0);
  const debouncedSearch = useDebouncedValue(search, 200);
  const institutional = isInstitutionalDonor((donorAccount as any)?.donor_type);
  // One dark theme for the whole portal, including dialogs and menus rendered outside the page root.
  useEffect(() => { document.body.classList.add('donor-theme'); return () => document.body.classList.remove('donor-theme'); }, []);
  useEffect(() => { setPage(0); }, [debouncedSearch, programmeFilter, sortBy]);
  useEffect(() => { if (donorAccount?.id && access) void logActivity(DONOR_ACTIVITY.SIGN_IN).catch(() => undefined); }, [donorAccount?.id, !!access]);

  const visibleBeneficiaries = useMemo(() => {
    const list = (sponsoredBeneficiaries || []).filter((bd: any) => bd.beneficiary);
    const term = debouncedSearch.trim().toLowerCase();
    const byProgramme = programmeFilter
      ? list.filter((bd: any) =>
          bd.program_ids?.includes(programmeFilter) ||
          (enrollments || []).some(
            (e: any) => e.beneficiary_id === bd.beneficiary?.id && e.program_id === programmeFilter,
          ),
        )
      : list;
    const filtered = term
      ? byProgramme.filter((bd: any) => {
          const b = bd.beneficiary;
          return (
            (b.display_name || '').toLowerCase().includes(term) ||
            (b.first_name || '').toLowerCase().includes(term) ||
            (b.last_name || '').toLowerCase().includes(term) ||
            (b.beneficiary_code || '').toLowerCase().includes(term)
          );
        })
      : byProgramme;
    return [...filtered].sort((a: any, b: any) => {
      if (sortBy === 'recent') {
        return new Date(b.donation_date || 0).getTime() - new Date(a.donation_date || 0).getTime();
      }
      return (a.beneficiary.display_name || '').localeCompare(b.beneficiary.display_name || '');
    });
  }, [sponsoredBeneficiaries, debouncedSearch, sortBy, programmeFilter, enrollments]);

  const firstChildId = (sponsoredBeneficiaries || []).find((bd: any) => bd.beneficiary)?.beneficiary?.id as string | undefined;
  useEffect(() => {
    if (institutional || selectedBeneficiary || !firstChildId) return;
    setSelectedBeneficiary(firstChildId);
    setLoadingDetail(true);
    Promise.all([fetchBeneficiaryAcademics(firstChildId), fetchBeneficiaryProgression(firstChildId)])
      .then(([acad, prog]) => { setAcademics(acad); setProgression(prog); })
      .catch(() => toast.error('Failed to load details'))
      .finally(() => setLoadingDetail(false));
  }, [institutional, firstChildId]);

  if (loading || isLoading) {
    return (
      <div className="donor-theme min-h-screen flex items-center justify-center bg-background">
        <Skeleton className="h-32 w-64" />
      </div>
    );
  }

  // Not signed in at all → send to donor login
  if (!user) return <Navigate to="/donor/login" replace />;

  const handleSignOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) { toast.error(error.message); return; }
    navigate('/donor/login');
  };

  // Signed in but no linked donor account → show a friendly explanation
  // instead of silently bouncing to the login screen.
  if (!isDonor) {
    return (
      <div className="donor-theme min-h-screen flex items-center justify-center bg-background px-4">
        <Card className="max-w-md w-full border-border/50 shadow-lg">
          <CardContent className="p-8 text-center space-y-5">
            <div className="h-14 w-14 rounded-2xl bg-warning/10 flex items-center justify-center mx-auto">
              <ShieldAlert className="h-7 w-7 text-warning" />
            </div>
            <div className="space-y-2">
              <h1 className="text-xl font-bold text-foreground">No donor account linked</h1>
              <p className="text-sm text-muted-foreground">
                You're signed in as <span className="font-medium text-foreground">{user.email}</span>,
                but this email isn't linked to a donor account in this organization.
              </p>
              <p className="text-xs text-muted-foreground pt-2">
                If you're a donor, ask the organization admin to provision your portal access.
                If you're a staff member, use the main app instead.
              </p>
            </div>
            <div className="flex flex-col gap-2 pt-2">
              <Button onClick={() => navigate('/')} className="w-full">
                <ArrowLeft className="h-4 w-4 mr-2" /> Go to main app
              </Button>
              <Button variant="ghost" size="sm" onClick={handleSignOut}>
                <LogOut className="h-4 w-4 mr-2" /> Sign out
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (access?.mfa_required && !access.mfa_satisfied) {
    return <div className="donor-theme min-h-screen grid place-items-center p-4"><Card className="max-w-md w-full"><CardContent className="p-6 space-y-4 text-center">
      <ShieldAlert className="h-8 w-8 mx-auto text-warning" />
      <h1 className="text-xl font-bold">Two-factor sign-in required</h1>
      <p className="text-sm text-muted-foreground">Owners and finance officers of institutional donors must use an authenticator app before viewing the portal.</p>
      <Button className="w-full" onClick={() => navigate('/setup-2fa?next=/donor/dashboard')}>Set up or verify two-factor sign-in</Button>
      <Button variant="ghost" onClick={handleSignOut}>Sign out</Button>
    </CardContent></Card></div>;
  }

  const handleViewBeneficiary = async (beneficiaryId: string) => {
    setSelectedBeneficiary(beneficiaryId);
    setLoadingDetail(true);
    try {
      const [acad, prog] = await Promise.all([
        fetchBeneficiaryAcademics(beneficiaryId),
        fetchBeneficiaryProgression(beneficiaryId),
      ]);
      setAcademics(acad);
      setProgression(prog);
    } catch {
      toast.error('Failed to load details');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleDownload = async (fileUrl: string, title: string) => {
    try {
      const url = await getDocumentDownloadUrl(fileUrl);
      if (url) {
        window.open(url, '_blank');
        toast.success(`Downloading ${title}`);
      } else {
        toast.error('Could not generate download link');
      }
    } catch {
      toast.error('Download failed');
    }
  };

  const totalSponsored = new Set(sponsoredBeneficiaries?.map((b: any) => b.beneficiary?.id).filter(Boolean)).size;
  const totalContributed = sponsoredBeneficiaries?.reduce(
    (sum, bd) => sum + (bd.amount_received || 0), 0
  ) || 0;
  const selectedData = sponsoredBeneficiaries?.find(
    (b) => b.beneficiary?.id === selectedBeneficiary
  );

  const docsByType = {
    progress_report: donorDocuments?.filter(d => (d as any).document_type === 'progress_report') || [],
    thank_you_letter: donorDocuments?.filter(d => (d as any).document_type === 'thank_you_letter') || [],
    audit_report: donorDocuments?.filter(d => (d as any).document_type === 'audit_report') || [],
    program_report: donorDocuments?.filter(d => (d as any).document_type === 'program_report') || [],
    other: donorDocuments?.filter(d => !['progress_report', 'thank_you_letter', 'audit_report', 'program_report'].includes((d as any).document_type)) || [],
  };

  return (
    <div className="donor-theme min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-card/95 backdrop-blur border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-primary flex items-center justify-center">
              <Heart className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="font-bold text-foreground text-lg leading-tight">Donor Portal</h1>
              <p className="text-xs text-muted-foreground">Welcome, {donorAccount?.donor_name}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {lastUpdatedAt ? (
              <span className="hidden sm:inline text-[11px] text-muted-foreground">
                Last updated · {new Date(lastUpdatedAt).toLocaleTimeString()}
              </span>
            ) : null}
            <Button variant="ghost" size="sm" onClick={() => refetchAll?.()} title="Refresh">
              Refresh
            </Button>
            <CurrencySelector />
            <Button variant="ghost" size="sm" onClick={handleSignOut}>
              <LogOut className="h-4 w-4 mr-2" /> Sign Out
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {!institutional && access?.children && (
          <section aria-label="Your sponsored children" className="space-y-4">
            {(sponsoredBeneficiaries || []).filter((bd: any) => bd.beneficiary).length > 1 && (
              <ul className="flex gap-2 overflow-x-auto no-scrollbar" aria-label="Choose a child">
                {(sponsoredBeneficiaries || []).filter((bd: any) => bd.beneficiary).map((bd: any) => (
                  <li key={bd.beneficiary.id}>
                    <Button size="sm" variant={selectedBeneficiary === bd.beneficiary.id ? 'default' : 'outline'} className="min-h-[44px] rounded-xl" onClick={() => handleViewBeneficiary(bd.beneficiary.id)}>
                      {bd.beneficiary.consent_given ? bd.beneficiary.first_name : 'Sponsored participant'}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {selectedData ? (
              <SponsorBeneficiaryDetail data={selectedData} academics={academics} progression={progression} loading={loadingDetail} />
            ) : totalSponsored === 0 ? (
              <Card className="rounded-2xl"><CardContent className="p-8 text-center text-donor-secondary">
                Your child's profile appears here as soon as the organisation links your sponsorship.
              </CardContent></Card>
            ) : <Skeleton className="h-96 rounded-2xl" />}
          </section>
        )}

        {!institutional && access?.money_summary && <DonorFinancialSummary totals={totals} />}

        {!institutional && programmes.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground">
              {totalSponsored} sponsored {totalSponsored === 1 ? 'beneficiary' : 'beneficiaries'}:
            </span>
            {programmes.map((p) => (
              <Button
                key={p.id}
                size="sm"
                variant={programmeFilter === p.id ? 'default' : 'outline'}
                className="h-7 text-xs"
                onClick={() => {
                  setProgrammeFilter(programmeFilter === p.id ? null : p.id);
                  setTab('beneficiaries');
                }}
              >
                {p.count} {p.name}
              </Button>
            ))}
            {programmeFilter && (
              <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setProgrammeFilter(null)}>
                Clear filter
              </Button>
            )}
          </div>
        )}

        <p className="text-[11px] text-muted-foreground">{FX_DISCLOSURE}</p>

        {!institutional && access?.children && <UpcomingMilestones />}

        <Tabs value={tab || (institutional ? OVERVIEW_TAB.OVERVIEW : access?.impact ? 'feed' : access?.money ? 'money' : 'reports')} onValueChange={setTab} className="space-y-6">
          <TabsList className="bg-muted/50 flex flex-wrap h-auto justify-start">
            {institutional && <TabsTrigger value={OVERVIEW_TAB.OVERVIEW} className="gap-2">
              <TrendingUp className="h-4 w-4" /> Overview
            </TabsTrigger>}
            {access?.impact && <TabsTrigger value="feed" className="gap-2">
              <Sparkles className="h-4 w-4" /> Impact Feed
            </TabsTrigger>}
            {access?.money && <TabsTrigger value="money" className="gap-2">
              <Wallet className="h-4 w-4" /> Where my money went
            </TabsTrigger>}
            {access?.children && <TabsTrigger value="beneficiaries" className="gap-2">
              <Users className="h-4 w-4" /> {institutional ? 'Children' : 'My children'}
            </TabsTrigger>}
            <TabsTrigger value="programmes" className="gap-2">
              <Building2 className="h-4 w-4" /> Programmes
            </TabsTrigger>
            {access?.money && <TabsTrigger value="allocations" className="gap-2">
              <Wallet className="h-4 w-4" /> Allocations
              {donorAllocations && donorAllocations.length > 0 && (
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0 ml-1">{donorAllocations.length}</Badge>
              )}
            </TabsTrigger>}
            <TabsTrigger value="impact" className="gap-2">
              <Sparkles className="h-4 w-4" /> Impact Stories
            </TabsTrigger>
            <TabsTrigger value="reports" className="gap-2">
              <FileText className="h-4 w-4" /> Reports
            </TabsTrigger>
            {access?.children && <TabsTrigger value="visits" className="gap-2">
              <Users className="h-4 w-4" /> Visits
            </TabsTrigger>}
            {access?.team && <TabsTrigger value="team" className="gap-2"><Users className="h-4 w-4" /> Team</TabsTrigger>}
            <TabsTrigger value="documents" className="gap-2">
              <FileText className="h-4 w-4" /> Documents
            </TabsTrigger>
          </TabsList>

          {institutional && <TabsContent value={OVERVIEW_TAB.OVERVIEW}>
            <InstitutionDashboard onNavigate={(next, programmeId) => { if (programmeId !== undefined) setProgrammeFilter(programmeId); setTab(next); }} />
          </TabsContent>}
          {access?.impact && <TabsContent value="feed"><DonorImpactFeed /></TabsContent>}
          {access?.team && donorAccount?.id && <TabsContent value="team"><DonorTeamPanel donorAccountId={donorAccount.id} /></TabsContent>}

          {access?.money && <TabsContent value="money"><div className="space-y-6">{institutional && access?.money_summary && <DonorFinancialSummary totals={totals} />}<DonorMoneyFlow /></div></TabsContent>}

          {/* Beneficiaries Tab */}
          {access?.children && <TabsContent value="beneficiaries">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Beneficiary List */}
              <div className="lg:col-span-1 space-y-3">
                <h3 className="font-semibold text-foreground text-sm uppercase tracking-wider">
                  Sponsored Beneficiaries
                </h3>

                {totalSponsored > 0 && (
                  <div className="space-y-2">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search by name or code"
                        aria-label="Search sponsored beneficiaries"
                        className="pl-9 pr-10 min-h-[44px]"
                      />
                      {search && (
                        <button
                          type="button"
                          onClick={() => setSearch('')}
                          aria-label="Clear search"
                          className="absolute right-1 top-1/2 -translate-y-1/2 h-9 w-9 grid place-items-center rounded-md text-muted-foreground hover:text-foreground"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground">
                        {visibleBeneficiaries.length} of {totalSponsored} shown
                      </span>
                      {institutional && programmes.length > 0 && (
                        <Select value={programmeFilter ?? 'all'} onValueChange={(v) => setProgrammeFilter(v === 'all' ? null : v)}>
                          <SelectTrigger className="h-9 w-[160px] text-xs" aria-label="Filter by programme"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">All programmes</SelectItem>
                            {programmes.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      )}
                      {totalSponsored > 10 && (
                        <Select value={sortBy} onValueChange={(v) => setSortBy(v as any)}>
                          <SelectTrigger className="h-9 w-[150px] text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="name">Name A–Z</SelectItem>
                            <SelectItem value="recent">Recently added</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                    </div>
                  </div>
                )}

                <ScrollArea className="h-[min(70dvh,720px)]">
                  <ul className="grid grid-cols-2 gap-3 pr-2" aria-label="Sponsored beneficiaries">
                    {visibleBeneficiaries.slice(page * CHILDREN_PAGE_SIZE, (page + 1) * CHILDREN_PAGE_SIZE).map((bd: any) => {
                      const b = bd.beneficiary as any;
                      if (!b) return null;
                      const isSelected = selectedBeneficiary === b.id;
                      const consented = !!b.consent_given;
                      const age = b.date_of_birth ? differenceInYears(new Date(), new Date(b.date_of_birth)) : null;
                      const prog = (enrollments || []).find((e: any) => e.beneficiary_id === b.id)?.program?.name;
                      return (
                        <li key={b.id}>
                          <button
                            type="button"
                            onClick={() => handleViewBeneficiary(b.id)}
                            aria-pressed={isSelected}
                            className={`w-full text-left rounded-2xl border bg-card p-2 transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${isSelected ? 'ring-2 ring-primary' : 'border-border/50'}`}
                          >
                            <DonorPortrait photoPath={b.photo_url} consented={consented} name={consented ? b.first_name : null} compact />
                            <div className="px-1 pt-2 pb-1 space-y-1">
                              <p className="font-semibold text-foreground text-sm truncate">
                                {consented ? b.display_name : 'Sponsored participant'}
                              </p>
                              {age != null && <p className="text-xs text-muted-foreground">{age} years</p>}
                              {prog && <Badge variant="secondary" className="text-[10px] max-w-full truncate">{prog}</Badge>}
                            </div>
                          </button>
                        </li>
                      );
                    })}
                    {totalSponsored > 0 && visibleBeneficiaries.length === 0 && (
                      <li className="col-span-2 text-center py-12 text-muted-foreground">
                        <Search className="h-10 w-10 mx-auto mb-3 opacity-30" />
                        <p className="text-sm">
                          No sponsored beneficiaries match “{debouncedSearch}”
                        </p>
                        <Button variant="link" size="sm" onClick={() => setSearch('')}>
                          Clear search
                        </Button>
                      </li>
                    )}
                    {totalSponsored === 0 && (
                      <li className="col-span-2 text-center py-12 text-muted-foreground">
                        <Users className="h-10 w-10 mx-auto mb-3 opacity-30" />
                        <p className="text-sm">No sponsored beneficiaries yet</p>
                      </li>
                    )}
                  </ul>
                </ScrollArea>
                {visibleBeneficiaries.length > CHILDREN_PAGE_SIZE && (
                  <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button>
                    <span>Page {page + 1} of {Math.ceil(visibleBeneficiaries.length / CHILDREN_PAGE_SIZE)}</span>
                    <Button size="sm" variant="outline" disabled={(page + 1) * CHILDREN_PAGE_SIZE >= visibleBeneficiaries.length} onClick={() => setPage(page + 1)}>Next</Button>
                  </div>
                )}
              </div>

              {/* Beneficiary Detail */}
              <div className="lg:col-span-2">
                {selectedBeneficiary && selectedData ? (
                  <SponsorBeneficiaryDetail
                    data={selectedData}
                    academics={academics}
                    progression={progression}
                    loading={loadingDetail}
                  />
                ) : (
                  <Card className="border-border/50 h-[600px] flex items-center justify-center">
                    <div className="text-center text-muted-foreground">
                      <Eye className="h-12 w-12 mx-auto mb-3 opacity-20" />
                      <p className="font-medium">Select a beneficiary</p>
                      <p className="text-sm mt-1">Click on a beneficiary to view their profile and progress</p>
                    </div>
                  </Card>
                )}
              </div>
            </div>
          </TabsContent>}

          <TabsContent value="programmes">
            <DonorProgrammesTab
              onSelectProgramme={(id) => { setProgrammeFilter(id); setTab('beneficiaries'); }}
            />
          </TabsContent>

          {access?.money && <TabsContent value="allocations"><DonorAllocationsTab /></TabsContent>}

          <TabsContent value="impact">
            <div className="space-y-6">
              <DonorNeedsBreakdown />
              <DonorImpactStoriesTab />
            </div>
          </TabsContent>

          <TabsContent value="reports">
            <DonorReportsTab />
          </TabsContent>

          {/* Documents Tab */}
          <TabsContent value="documents">
            <div className="space-y-6">
              <DocumentSection
                title="Progress Reports"
                icon={<BookOpen className="h-5 w-5 text-primary" />}
                docs={docsByType.progress_report}
                onDownload={handleDownload}
              />
              <DocumentSection
                title="Thank You Letters"
                icon={<Heart className="h-5 w-5 text-destructive" />}
                docs={docsByType.thank_you_letter}
                onDownload={handleDownload}
              />
              <DocumentSection
                title="Audit Reports"
                icon={<FileText className="h-5 w-5 text-warning" />}
                docs={docsByType.audit_report}
                onDownload={handleDownload}
              />
              <DocumentSection
                title="Program Reports"
                icon={<Building2 className="h-5 w-5 text-accent" />}
                docs={docsByType.program_report}
                onDownload={handleDownload}
              />
              {docsByType.other.length > 0 && (
                <DocumentSection
                  title="Other Documents"
                  icon={<FileText className="h-5 w-5 text-muted-foreground" />}
                  docs={docsByType.other}
                  onDownload={handleDownload}
                />
              )}
              {(donorDocuments?.length || 0) === 0 && (
                <Card className="border-border/50">
                  <CardContent className="py-16 text-center text-muted-foreground">
                    <FileText className="h-12 w-12 mx-auto mb-3 opacity-20" />
                    <p className="font-medium">No documents shared yet</p>
                    <p className="text-sm mt-1">Progress reports, audited accounts and thank-you letters appear here when the organisation publishes them, usually in the first weeks after each quarter.</p>
                  </CardContent>
                </Card>
              )}
            </div>
          </TabsContent>

          {access?.children && <TabsContent value="visits">
            {donorAccount?.id && donorAccount?.organization_id ? (
              <DonorVisitRequestsTab donorAccountId={donorAccount.id} organizationId={donorAccount.organization_id} />
            ) : null}
          </TabsContent>}
        </Tabs>
      </main>
    </div>
  );
}

function DocumentSection({ title, icon, docs, onDownload }: {
  title: string;
  icon: React.ReactNode;
  docs: any[];
  onDownload: (url: string, title: string) => void;
}) {
  if (docs.length === 0) return null;
  return (
    <Card className="border-border/50">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">{icon} {title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {docs.map((doc) => (
            <div key={doc.id} className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm text-foreground truncate">{doc.title}</p>
                {doc.description && (
                  <p className="text-xs text-muted-foreground mt-0.5 truncate">{doc.description}</p>
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  Updated {format(new Date(doc.updated_at), 'MMM d, yyyy')}
                </p>
              </div>
              {doc.current_file_url && (
                <Button
                  size="sm"
                  variant="outline"
                  className="ml-3 shrink-0"
                  onClick={() => onDownload(doc.current_file_url, doc.title)}
                >
                  <Download className="h-4 w-4 mr-1" /> Download
                </Button>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
