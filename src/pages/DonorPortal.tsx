import { useMemo, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useDonorPortal } from '@/hooks/useDonorPortal';
import { format, differenceInYears } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import {
  Heart, Users, FileText, Download, GraduationCap, MapPin,
  Calendar, LogOut, User, ChevronRight, School, Building2,
  BookOpen, TrendingUp, Eye, ArrowLeft, ShieldAlert, Wallet, Sparkles,
  Search, X, RefreshCw, LayoutDashboard, FolderHeart, BookHeart, FolderOpen,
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
import { DonorMoneyFlow } from '@/components/donor-portal/DonorMoneyFlow';
import { DonorReportsTab } from '@/components/donor-portal/DonorReportsTab';
import { useDonorFx } from '@/hooks/useDonorFx';
import { FxAmount } from '@/components/donor-portal/FxAmount';
import { DonorProgrammesTab } from '@/components/donor-portal/DonorProgrammesTab';
import { DonorPortrait } from '@/components/donor-portal/DonorPortrait';
import { SponsorBeneficiaryDetail } from '@/components/donor-portal/SponsorBeneficiaryDetail';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { BeneficiarySearchCombobox, type SearchPerson } from '@/components/donor-portal/BeneficiarySearchCombobox';
import { findMatch, programmeChipClass, programmesByChildFrom, toSearchPeople } from '@/lib/donorPortalDisplay';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';
import { money } from '@/lib/donorMoney';
import { DonorTeamPanel } from '@/components/donor-portal/DonorTeamPanel';
import { DONOR_ACTIVITY } from '@/lib/donorTeam';
import { useEffect } from 'react';
import { InstitutionDashboard } from '@/components/donor-portal/InstitutionDashboard';
import { isInstitutionalDonor, OVERVIEW_TAB } from '@/lib/donorOverview';
import { canonicalDonorTab, LANDING_PERIOD, LANDING_TAB, STORY_FILTER, type LandingPeriod } from '@/lib/donorLanding';
import { useDonorLanding } from '@/hooks/useDonorLanding';
import { DonorLandingMoney } from '@/components/donor-portal/DonorLandingMoney';
import { DonorStoriesTab } from '@/components/donor-portal/DonorStoriesTab';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuLabel } from '@/components/ui/dropdown-menu';

const CHILDREN_PAGE_SIZE = 24;

export default function DonorPortal() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const {
    donorAccount, access, logActivity, sponsoredBeneficiaries, donorDocuments,
    fetchBeneficiaryAcademics, fetchBeneficiaryProgression,
    getDocumentDownloadUrl, isLoading, documentsLoading, isDonor,
    donorAllocations, refetchAll,
    programmes, enrollments, activeEnrollments, totals, currency, sharedBeneficiaryDocuments,
  } = useDonorPortal();
  const fx = useDonorFx(currency);

  const [selectedBeneficiary, setSelectedBeneficiary] = useState<string | null>(null);
  const [academics, setAcademics] = useState<any[]>([]);
  const [progression, setProgression] = useState<any[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'recent'>('name');
  const [programmeFilter, setProgrammeFilter] = useState<string | null>(null);
  const [params, setParams] = useSearchParams();
  const tab = canonicalDonorTab(params.get('tab') || 'overview');
  const periodParam = params.get('period') || LANDING_PERIOD.YEAR;
  const period = (Object.values(LANDING_PERIOD) as string[]).includes(periodParam) ? periodParam as LandingPeriod : LANDING_PERIOD.YEAR;
  const landing = useDonorLanding(period);
  const setTab = (next: string) => setParams(prev => { const p=new URLSearchParams(prev); p.set('tab',canonicalDonorTab(next)); p.delete('programme'); p.delete('since'); p.delete('focus'); p.delete('filter'); return p; });
  useEffect(() => {
    const old = params.get('tab');
    if (old && old !== tab) setParams(prev => { const p=new URLSearchParams(prev); p.set('tab',tab); if (old==='visits') p.set('filter',STORY_FILTER.VISITS); else if (old==='impact') p.set('filter',STORY_FILTER.STORIES); else if (old==='feed') p.set('filter',STORY_FILTER.UPDATES); return p; },{replace:true});
  },[params,tab]);
  useEffect(() => { if (!access) return; if ((tab===LANDING_TAB.MONEY && !access.money) || (tab===LANDING_TAB.CHILDREN && !access.children) || (tab===LANDING_TAB.TEAM && !access.team) || (tab===LANDING_TAB.STORIES && !access.impact && !access.children)) setTab(LANDING_TAB.OVERVIEW); },[tab,access]);
  const [page, setPage] = useState(0);
  const debouncedSearch = useDebouncedValue(search, 150);
  const institutional = isInstitutionalDonor((donorAccount as any)?.donor_type);
  // One dark theme for the whole portal, including dialogs and menus rendered outside the page root.
  useEffect(() => { document.body.classList.add('donor-theme'); return () => document.body.classList.remove('donor-theme'); }, []);
  useEffect(() => { setPage(0); }, [debouncedSearch, programmeFilter, sortBy]);
  useEffect(() => { if (donorAccount?.id && access) void logActivity(DONOR_ACTIVITY.SIGN_IN).catch(() => undefined); }, [donorAccount?.id, !!access]);

  const programmesByChild = useMemo(() => programmesByChildFrom(activeEnrollments as any[]), [activeEnrollments]);
  const searchPeople: SearchPerson[] = useMemo(() => toSearchPeople(sponsoredBeneficiaries || [], programmesByChild), [sponsoredBeneficiaries, programmesByChild]);

  const visibleBeneficiaries = useMemo(() => {
    const list = (sponsoredBeneficiaries || []).filter((bd: any) => bd.beneficiary);
    const byProgramme = programmeFilter
      ? list.filter((bd: any) => (programmesByChild.get(bd.beneficiary.id) || []).some((p) => p.id === programmeFilter))
      : list;
    const term = debouncedSearch.trim();
    const filtered = term
      ? byProgramme.filter((bd: any) => {
          const b = bd.beneficiary;
          return !!((b.consent_given && b.first_name && findMatch(b.display_name, term)) || findMatch(b.beneficiary_code, term));
        })
      : byProgramme;
    return [...filtered].sort((a: any, b: any) => {
      if (sortBy === 'recent') {
        return new Date(b.donation_date || 0).getTime() - new Date(a.donation_date || 0).getTime();
      }
      return (a.beneficiary.display_name || '').localeCompare(b.beneficiary.display_name || '');
    });
  }, [sponsoredBeneficiaries, debouncedSearch, sortBy, programmeFilter, programmesByChild]);

  const [scrollTarget, setScrollTarget] = useState<string | null>(null);
  const selectFromSearch = (id: string) => {
    const idx = visibleBeneficiaries.findIndex((bd: any) => bd.beneficiary.id === id);
    if (idx >= 0) setPage(Math.floor(idx / CHILDREN_PAGE_SIZE));
    void handleViewBeneficiary(id);
    setScrollTarget(id);
  };
  useEffect(() => {
    if (!scrollTarget) return;
    const t = window.setTimeout(() => {
      document.getElementById(`donor-card-${scrollTarget}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      setScrollTarget(null);
    }, 60);
    return () => window.clearTimeout(t);
  }, [scrollTarget, page]);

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
      <header className="donor-topbar sticky top-0 z-sticky border-b border-border">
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
            <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" className="gap-2" aria-label="Account menu"><Avatar className="h-8 w-8"><AvatarFallback>{(donorAccount?.name || donorAccount?.donor_name || 'D').slice(0,1)}</AvatarFallback></Avatar><span className="hidden max-w-48 truncate sm:inline">{donorAccount?.name || donorAccount?.donor_name || 'Your account'}</span></Button></DropdownMenuTrigger><DropdownMenuContent align="end" className="donor-theme w-64"><DropdownMenuLabel className="break-words">{donorAccount?.name || donorAccount?.donor_name}</DropdownMenuLabel><div className="px-2 py-2"><CurrencySelector /></div><DropdownMenuSeparator />{access?.team && <DropdownMenuItem onSelect={() => setTab(LANDING_TAB.TEAM)}><Users className="mr-2 h-4 w-4" />Team</DropdownMenuItem>}<DropdownMenuItem onSelect={() => refetchAll?.()}><RefreshCw className="mr-2 h-4 w-4" />Refresh</DropdownMenuItem><DropdownMenuItem onSelect={handleSignOut}><LogOut className="mr-2 h-4 w-4" />Sign out</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <Tabs value={tab} onValueChange={setTab} className="space-y-6">
          <div className="overflow-x-auto no-scrollbar"><TabsList className="flex h-auto w-max min-w-full flex-nowrap justify-start gap-1 bg-muted/50">
            <TabsTrigger value="overview"><LayoutDashboard className="mr-2 h-4 w-4 shrink-0" strokeWidth={1.75} />Overview</TabsTrigger>
            {access?.children && <TabsTrigger value="beneficiaries"><Users className="mr-2 h-4 w-4 shrink-0" strokeWidth={1.75} />Children</TabsTrigger>}
            <TabsTrigger value="programmes"><FolderHeart className="mr-2 h-4 w-4 shrink-0" strokeWidth={1.75} />Programmes</TabsTrigger>
            {access?.money && <TabsTrigger value="money"><Wallet className="mr-2 h-4 w-4 shrink-0" strokeWidth={1.75} />Money</TabsTrigger>}
            {(access?.impact || access?.children) && <TabsTrigger value="stories"><BookHeart className="mr-2 h-4 w-4 shrink-0" strokeWidth={1.75} />Stories &amp; updates</TabsTrigger>}
            <TabsTrigger value="reports"><FileText className="mr-2 h-4 w-4 shrink-0" strokeWidth={1.75} />Reports</TabsTrigger>
            <TabsTrigger value="documents"><FolderOpen className="mr-2 h-4 w-4 shrink-0" strokeWidth={1.75} />Documents</TabsTrigger>
          </TabsList></div>
          <div className="flex flex-wrap items-center gap-2" aria-label="Reporting period">{Object.entries({[LANDING_PERIOD.YEAR]:'This year',[LANDING_PERIOD.TERM]:'This term',[LANDING_PERIOD.ALL]:'All time'}).map(([key,label]) => <Button key={key} size="sm" variant={period===key ? 'default':'outline'} disabled={key===LANDING_PERIOD.TERM && !landing.dates.termAvailable} onClick={() => setParams(prev => { const p=new URLSearchParams(prev); p.set('period',key); return p; })}>{label}</Button>)}</div>
          <TabsContent value="overview"><InstitutionDashboard period={period} onSelectChild={id => { setTab(LANDING_TAB.CHILDREN); void handleViewBeneficiary(id); }} onNavigate={(next,programmeId,options) => { if (programmeId) setProgrammeFilter(programmeId); setParams(prev => { const p=new URLSearchParams(prev); p.set('tab',canonicalDonorTab(next)); p.delete('programme'); p.delete('since'); p.delete('focus'); p.delete('filter'); if (programmeId && canonicalDonorTab(next)===LANDING_TAB.PROGRAMMES) p.set('programme',programmeId); if(options?.filter) p.set('filter',options.filter); if(options?.since) p.set('since',options.since); if(options?.focus) p.set('focus',options.focus); return p; }); }} /></TabsContent>
          {access?.team && donorAccount?.id && <TabsContent value="team"><DonorTeamPanel donorAccountId={donorAccount.id} /></TabsContent>}
          {(access?.impact || access?.children) && <TabsContent value="stories"><DonorStoriesTab period={period} filter={params.get('filter') || STORY_FILTER.ALL} since={params.get('since')} focus={params.get('focus')} onFilter={filter => setParams(prev => { const p=new URLSearchParams(prev); p.set('filter',filter); p.delete('focus'); return p; })} onClearNew={() => setParams(prev => { const p=new URLSearchParams(prev); p.delete('since'); return p; })} /></TabsContent>}
          {access?.money && <TabsContent value="money"><div className="space-y-6"><DonorLandingMoney report={landing.report.data} loading={landing.report.isLoading} currency={currency} period={landing.dates} /><DonorMoneyFlow periodStart={landing.dates.start} periodEnd={landing.dates.end} /><DonorAllocationsTab periodStart={landing.dates.start} periodEnd={landing.dates.end} /></div></TabsContent>}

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
                    <BeneficiarySearchCombobox people={searchPeople} value={search} onValueChange={setSearch} onSelect={selectFromSearch} />
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground">
                        {visibleBeneficiaries.length} of {totalSponsored} shown
                      </span>
                      {programmes.some((p) => p.count > 0) && (
                        <Select value={programmeFilter ?? 'all'} onValueChange={(v) => setProgrammeFilter(v === 'all' ? null : v)}>
                          <SelectTrigger className="h-9 w-[180px] text-xs" aria-label="Filter by programme"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">All programmes ({totalSponsored})</SelectItem>
                            {programmes.filter((p) => p.count > 0).map((p) => <SelectItem key={p.id} value={p.id}>{p.name} ({p.count})</SelectItem>)}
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
                      const progs = programmesByChild.get(b.id) || [];
                      return (
                        <li key={b.id} id={`donor-card-${b.id}`}>
                          <button
                            type="button"
                            onClick={() => handleViewBeneficiary(b.id)}
                            aria-pressed={isSelected}
                            className={`w-full text-left rounded-2xl border bg-card p-2 transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${isSelected ? 'ring-2 ring-primary' : 'border-border/50'}`}
                          >
                            <DonorPortrait photoPath={b.photo_url} consented={consented} name={consented ? b.display_name : null} compact />
                            <div className="px-1 pt-2 pb-1 space-y-1">
                              <p className="font-semibold text-donor-heading text-sm break-words">
                                {consented && b.first_name ? b.display_name : 'Sponsored participant'}
                              </p>
                              {age != null && <p className="text-xs text-muted-foreground">{age} years</p>}
                              {progs.length > 0 && (
                                <span className="flex flex-wrap gap-1">
                                  {progs.map((g) => <span key={g.id} className={cn('rounded-full border px-2 py-0.5 text-[11px] font-medium leading-tight', programmeChipClass(g.id))}>{g.name}</span>)}
                                </span>
                              )}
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
                      <Eye aria-hidden="true" className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
                      <p className="font-medium text-donor-heading">Select a beneficiary</p>
                      <p className="text-sm mt-1">Click on a beneficiary to view their profile and progress</p>
                    </div>
                  </Card>
                )}
              </div>
            </div>
          </TabsContent>}

          <TabsContent value="programmes">
            <DonorProgrammesTab
              period={period}
              selectedProgramme={params.get('programme')}
              onBack={() => setParams(prev => { const p=new URLSearchParams(prev); p.delete('programme'); return p; })}
              onSelectProgramme={id => setParams(prev => { const p=new URLSearchParams(prev); p.set('programme',id); return p; })}
              onOpenChildren={id => { setProgrammeFilter(id); setTab(LANDING_TAB.CHILDREN); }}
            />
          </TabsContent>

          <TabsContent value="reports">
            <DonorReportsTab periodStart={landing.dates.start} periodEnd={landing.dates.end} />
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
