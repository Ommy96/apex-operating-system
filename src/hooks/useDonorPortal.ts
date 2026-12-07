import { useMemo } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { ensureWritten } from '@/lib/settingsWrite';
import { useRealtimeSubscription } from '@/hooks/useRealtimeSubscription';
import { contactBirthdayAllowed, receivedContribution, receivedRows, transactionTotal, allocationTotal, EXCLUDED_ALLOCATION_STATUSES } from '@/lib/donorMoney';
import { sponsoredPeople, anniversaryDate, SPONSOR_STATUS, STORY_STATUS, MILESTONE_KIND } from '@/lib/donorSponsorship';
import { toast } from 'sonner';
import { DONOR_ACTIVITY, type DonorAccess } from '@/lib/donorTeam';
import { activeProgrammeEnrollments } from '@/lib/donorPortalDisplay';
function portalError(error: { message: string }): never { toast.error(error.message); throw error; }
async function allRows(makeQuery: () => any) { const rows: any[] = []; for (let offset = 0; ; offset += 500) { const { data, error } = await makeQuery().range(offset, offset + 499); if (error) portalError(error); rows.push(...(data || [])); if ((data || []).length < 500) return rows; } }

const sb = supabase as any;

const commonOpts = {
  staleTime: 30_000,
  refetchOnWindowFocus: true,
  refetchOnReconnect: true,
} as const;

export interface DonorProgramme {
  id: string;
  name: string;
  description: string | null;
  beneficiaryIds: string[];
  count: number;
  contributedBase: number;
  currency: string;
}

export function useDonorPortal(period: string = 'all') {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: donorAccount, isLoading: accountLoading, dataUpdatedAt: accountUpdatedAt } = useQuery({
    queryKey: ['donor-account', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data, error } = await sb.rpc('get_my_donor_account');
      if (error) portalError(error);
      return data?.[0] ?? null;
    },
    enabled: !!user?.id,
    ...commonOpts,
  });

  const donorId = donorAccount?.id;
  const orgId = donorAccount?.organization_id;
  const { data: access, isLoading: accessLoading } = useQuery({
    queryKey: ['donor-access', donorId, user?.id],
    enabled: !!donorId,
    queryFn: async () => {
      const { data, error } = await sb.rpc('get_donor_access', { _account: donorId });
      if (error) portalError(error);
      return (data ?? null) as DonorAccess | null;
    },
    ...commonOpts,
  });
  const logActivity = async (action: string, object?: string) => {
    if (!donorId) return;
    const { error } = await sb.rpc('log_donor_activity', { _account: donorId, _action: action, _object: object ?? null });
    if (error) portalError(error);
  };
  const currency = (donorAccount as any)?.preferred_currency || 'USD';

  const { data: sponsorshipData, isLoading: beneficiariesLoading, dataUpdatedAt: beneficiariesUpdatedAt } = useQuery({
    queryKey: ['donor-beneficiaries', donorId, period, access?.role],
    queryFn: async () => {
      if (!donorId || !orgId) return { people: [], receipts: [] };
      const [relationships, receipts] = await Promise.all([
        !access?.children ? Promise.resolve([]) : allRows(() => sb.from('sponsor_relationships').select(`
          id, beneficiary_id, started_on, start_date_verified, status, ended_on,
          beneficiary:beneficiaries!sponsor_relationships_beneficiary_id_fkey(
            id, photo_url, beneficiary_code, beneficiary_type, gender, grade, academic_level,
            institution_name, status, date_of_birth, county, bio, bio_updated_at, hobbies_list, interests, career_ambition,
            favourite_subject, personal_strengths, consent_given
          )`).eq('donor_account_id', donorId).eq('organization_id', orgId)
          .eq('status', SPONSOR_STATUS.ACTIVE).is('ended_on', null).order('id')),
        !access?.money ? Promise.resolve([]) : allRows(() => sb.from('beneficiary_donors').select('id, beneficiary_id, amount_received, currency, fx_snapshot, donation_id, donation_date, program_id')
          .eq('donor_account_id', donorId).eq('organization_id', orgId).order('id')),
      ]);
      // Names come only from the server lookup, which returns consented children only and applies the org's display setting.
      const { data: names, error: namesError } = access?.children
        ? await sb.rpc('get_donor_beneficiary_names', { _account: donorId })
        : { data: [], error: null };
      if (namesError) portalError(namesError);
      const nameById = new Map<string, string>((names || []).filter((n: any) => n.donor_name).map((n: any) => [n.beneficiary_id, n.donor_name]));
      const people = sponsoredPeople(relationships, receipts).map((p: any) => {
        const name = p.beneficiary.consent_given ? nameById.get(p.beneficiary.id) : undefined;
        return name ? { ...p, beneficiary: { ...p.beneficiary, first_name: name, display_name: name } } : p;
      });
      return { people, receipts };
    }, enabled: !!donorId && !!(access?.children || access?.money), ...commonOpts,
  });
  const sponsoredBeneficiaries = sponsorshipData?.people || [];
  const sponsorshipReceipts = sponsorshipData?.receipts || [];

  const sponsoredIds = useMemo(
    () => Array.from(new Set((sponsoredBeneficiaries || []).map((bd: any) => bd.beneficiary?.id).filter(Boolean))),
    [sponsoredBeneficiaries],
  );

  /* ------------------------------------------------------------------ */
  /* Enrollments — which programmes/projects their beneficiaries are in   */
  /* ------------------------------------------------------------------ */
  const { data: enrollments = [] } = useQuery({
    queryKey: ['donor-enrollments', donorId, sponsoredIds],
    queryFn: async () => {
      if (!sponsoredIds.length) return [];
      const out: any[] = [];
      for (let i = 0; i < sponsoredIds.length; i += 100) {
        const chunk = sponsoredIds.slice(i, i + 100);
        const { data, error } = await sb
          .from('beneficiary_services')
          .select(`
            id, beneficiary_id, program_id, project_id, status, enrolled_date, exit_date, project_name,
            program:programs!beneficiary_services_program_id_fkey(id, name, description, deleted_at),
            project:projects!beneficiary_services_project_id_fkey(id, name)
          `)
          .in('beneficiary_id', chunk);
        if (error) portalError(error);
        out.push(...(data || []));
      }
      return out;
    },
    enabled: !!donorId && sponsoredIds.length > 0,
    ...commonOpts,
  });

  /* ------------------------------------------------------------------ */
  /* Allocations (live) + committed intents fallback                      */
  /* ------------------------------------------------------------------ */
  const { data: donorAllocations, isLoading: allocationsLoading, dataUpdatedAt: allocationsUpdatedAt } = useQuery({
    queryKey: ['donor-allocations', donorId, currency, period],
    queryFn: async () => {
      if (!donorId) return [];
      const { data, error } = await sb
        .from('allocations')
        .select(`
          id, scope, status, amount_native, native_currency,
          amount_base, base_currency, fx_rate, fx_at, fx_snapshot, allocated_at,
          beneficiary:beneficiaries!allocations_beneficiary_id_fkey(id, display_name, photo_url),
          project:projects!allocations_project_id_fkey(id, name),
          program:programs!allocations_program_id_fkey(id, name)
        `)
        .eq('donor_account_id', donorId)
        .order('allocated_at', { ascending: false })
        .limit(1000);
      if (error) portalError(error);
      return data || [];
    },
    enabled: !!donorId && !!access?.money,
    ...commonOpts,
  });

  const { data: donationIntents = [] } = useQuery({
    queryKey: ['donor-intents', donorId, currency, period],
    queryFn: async () => {
      if (!donorId) return [];
      const { data, error } = await sb
        .from('donation_intents')
        .select('id, kind, restriction, committed_amount, committed_currency, committed_at, fx_snapshot, target_beneficiary_id, target_program_id, target_project_id')
        .eq('donor_account_id', donorId)
        .order('committed_at', { ascending: false })
        .limit(1000);
      if (error) portalError(error);
      return data || [];
    },
    enabled: !!donorId && !!access?.money,
    ...commonOpts,
  });

  const { data: donorPools } = useQuery({
    queryKey: ['donor-pools', donorId, currency],
    queryFn: async () => {
      if (!donorId) return [];
      const { data, error } = await sb
        .from('donor_pools')
        .select(`
          id, scope, currency, balance_native, balance_base,
          scope_beneficiary_id, scope_project_id, scope_program_id,
          beneficiary:beneficiaries!donor_pools_scope_beneficiary_id_fkey(display_name),
          project:projects!donor_pools_scope_project_id_fkey(name),
          program:programs!donor_pools_scope_program_id_fkey(name)
        `)
        .eq('donor_account_id', donorId);
      if (error) portalError(error);
      return data || [];
    },
    enabled: !!donorId,
    ...commonOpts,
  });

  /* ------------------------------------------------------------------ */
  /* Documents: org-level donor-visible + per-beneficiary shared docs     */
  /* ------------------------------------------------------------------ */
  const { data: donorDocuments, isLoading: documentsLoading } = useQuery({
    queryKey: ['donor-documents', orgId],
    queryFn: async () => {
      if (!orgId) return [];
      const { data, error } = await supabase
        .from('managed_documents')
        .select('*')
        .eq('organization_id', orgId)
        .eq('donor_visible', true)
        .order('updated_at', { ascending: false });
      if (error) portalError(error);
      return data || [];
    },
    enabled: !!orgId,
    ...commonOpts,
  });

  const { data: sharedBeneficiaryDocuments = [] } = useQuery({
    queryKey: ['donor-shared-beneficiary-documents', donorId, sponsoredIds],
    queryFn: async () => {
      if (!sponsoredIds.length) return [];
      const { data, error } = await sb
        .from('beneficiary_uploads')
        .select('id, beneficiary_id, document_name, document_type, description, file_url, file_size, created_at, share_with_sponsor')
        .eq('share_with_sponsor', true)
        .in('beneficiary_id', sponsoredIds.slice(0, 300))
        .order('created_at', { ascending: false });
      if (error) portalError(error);
      return data || [];
    },
    enabled: !!donorId && sponsoredIds.length > 0,
    ...commonOpts,
  });

  /* ------------------------------------------------------------------ */
  /* Impact stories — beneficiary- or programme-connected                 */
  /* ------------------------------------------------------------------ */
  const { data: impactStories, isLoading: storiesLoading } = useQuery({
    queryKey: ['donor-impact-stories', donorId, sponsoredIds],
    queryFn: async () => {
      if (!donorId) return [];
      const { data, error } = await sb
        .from('impact_stories')
        .select('id, title, story_text, theme, tags, photo_urls, published_at, beneficiary_id, project_id, program_id')
        .eq('status', STORY_STATUS.PUBLISHED)
        .is('deleted_at', null)
        .order('published_at', { ascending: false, nullsFirst: false })
        .limit(100);
      if (error) portalError(error);
      return data || [];
    },
    enabled: !!donorId,
    ...commonOpts,
  });

  /* ------------------------------------------------------------------ */
  /* Programme rollup for this donor                                      */
  /* ------------------------------------------------------------------ */
  const activeEnrollments = useMemo(() => activeProgrammeEnrollments(enrollments), [enrollments]);
  const programmes: DonorProgramme[] = useMemo(() => {
    const map = new Map<string, DonorProgramme>();
    const add = (id: string, name: string, description: string | null, beneficiaryId?: string | null, amount = 0, currencyCode = 'KES') => {
      if (!id) return;
      const existing = map.get(id) || {
        id, name, description, beneficiaryIds: [], count: 0, contributedBase: 0, currency: currencyCode,
      };
      if (beneficiaryId && !existing.beneficiaryIds.includes(beneficiaryId)) {
        existing.beneficiaryIds.push(beneficiaryId);
        existing.count = existing.beneficiaryIds.length;
      }
      existing.contributedBase += amount;
      if (!existing.description && description) existing.description = description;
      map.set(id, existing);
    };

    // Active enrolments are the single source for which programmes a child is in (matches the Overview counts).
    activeEnrollments.forEach((e: any) => add(e.program.id, e.program.name, e.program.description ?? null, e.beneficiary_id));
    (donorAllocations || []).forEach((a: any) => {
      if (a.program?.id && map.has(a.program.id)) add(a.program.id, a.program.name, null, null);
    });

    return Array.from(map.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [activeEnrollments, donorAllocations]);

  /* ------------------------------------------------------------------ */
  /* Upcoming milestones (birthdays, anniversaries)                       */
  /* ------------------------------------------------------------------ */
  const { data: org } = useQuery({
    queryKey: ['donor-org', orgId],
    queryFn: async () => {
      if (!orgId) return null;
      const { data, error } = await sb
        .from('organizations')
        .select('id, name, website, donor_birthday_alerts_enabled')
        .eq('id', orgId)
        .maybeSingle();
      if (error) portalError(error);
      return data;
    },
    enabled: !!orgId,
    ...commonOpts,
  });

  const { data: contactConsents = {} } = useQuery({
    queryKey: ['donor-contact-consent', donorId, sponsoredIds],
    enabled: !!donorId && sponsoredIds.length > 0,
    queryFn: async () => Object.fromEntries(await Promise.all(sponsoredIds.map(async (id: any) => {
      const { data, error } = await sb.rpc('donor_contact_permitted', { _beneficiary: id });
      if (error) portalError(error);
      return [id, data === true];
    }))), ...commonOpts,
  });

  const milestones = useMemo(() => {
    const birthdaysEnabled = org?.donor_birthday_alerts_enabled !== false;
    const now = new Date();
    const items: {
      kind: 'birthday' | 'anniversary';
      beneficiaryId: string;
      name: string;
      photoUrl: string | null;
      date: Date;
      daysAway: number;
      turningAge?: number;
    }[] = [];

    (sponsoredBeneficiaries || []).forEach((bd: any) => {
      const b = bd.beneficiary;
      if (!b) return;

      if (contactBirthdayAllowed(b.date_of_birth, contactConsents[b.id] === true, birthdaysEnabled)) {
        const dob = new Date(b.date_of_birth);
        const next = new Date(now.getFullYear(), dob.getMonth(), dob.getDate());
        if (next < new Date(now.getFullYear(), now.getMonth(), now.getDate())) next.setFullYear(now.getFullYear() + 1);
        const days = Math.round((next.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86_400_000);
        if (days <= 7) {
          items.push({
            kind: MILESTONE_KIND.BIRTHDAY,
            beneficiaryId: b.id,
            name: b.display_name,
            photoUrl: b.consent_given ? b.photo_url : null,
            date: next,
            daysAway: days,
            turningAge: next.getFullYear() - dob.getFullYear(),
          });
        }
      }

      const anniversary = anniversaryDate(bd.started_on, now);
      if (anniversary) {
        const programme = activeEnrollments.find((e: any) => e.beneficiary_id === b.id)?.program?.name || 'sponsorship';
        items.push({ kind: MILESTONE_KIND.ANNIVERSARY, beneficiaryId: b.id,
          name: b.consent_given && b.first_name ? b.display_name : `A sponsored child · ${programme} programme`,
          photoUrl: b.consent_given ? b.photo_url : null, ...anniversary });
      }
    });

    return items.sort((a, b) => a.daysAway - b.daysAway);
  }, [sponsoredBeneficiaries, org, contactConsents, activeEnrollments]);

  /* ------------------------------------------------------------------ */
  /* Mutations                                                            */
  /* ------------------------------------------------------------------ */
  const updatePreferredCurrency = useMutation({
    mutationFn: async (curr: string) => {
      if (!donorId) throw new Error('no_donor_account');
      const result = await sb.rpc('set_donor_currency', { _currency: curr });
      ensureWritten(result, 'Currency preference');
      return curr;
    },
    onMutate: async (curr: string) => {
      await queryClient.cancelQueries({ queryKey: ['donor-account', user?.id] });
      const prev = queryClient.getQueryData(['donor-account', user?.id]);
      queryClient.setQueryData(['donor-account', user?.id], (old: any) =>
        old ? { ...old, preferred_currency: curr } : old,
      );
      return { prev };
    },
    onError: (_e, _v, ctx: any) => {
      if (ctx?.prev) queryClient.setQueryData(['donor-account', user?.id], ctx.prev);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['donor-account'] });
      queryClient.invalidateQueries({ queryKey: ['currency-rates-all'] });
    },
  });

  const sendCorrespondence = useMutation({
    mutationFn: async (input: { beneficiaryId: string; message: string; kind?: string; subject?: string }) => {
      if (!donorId || !orgId) throw new Error('no_donor_account');
      const { data, error } = await sb
        .from('sponsor_correspondence')
        .insert({
          organization_id: orgId,
          donor_account_id: donorId,
          beneficiary_id: input.beneficiaryId,
          kind: input.kind || 'birthday_message',
          subject: input.subject || null,
          message: input.message,
        })
        .select()
        .maybeSingle();
      if (error) portalError(error);
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['donor-correspondence'] }),
  });

  const { data: correspondence = [] } = useQuery({
    queryKey: ['donor-correspondence', donorId],
    queryFn: async () => {
      if (!donorId) return [];
      const { data, error } = await sb
        .from('sponsor_correspondence')
        .select('*')
        .eq('donor_account_id', donorId)
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) portalError(error);
      return data || [];
    },
    enabled: !!donorId,
    ...commonOpts,
  });

  /* ------------------------------------------------------------------ */
  /* Live invalidation                                                    */
  /* ------------------------------------------------------------------ */
  const invalidateDonorKeys = () => {
    [
      'donor-account', 'donor-access', 'donor-beneficiaries', 'donor-enrollments', 'donor-documents',
      'donor-shared-beneficiary-documents', 'donor-allocations', 'donor-intents',
      'donor-pools', 'donor-impact-stories', 'donor-correspondence', 'donor-portal',
    ].forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
  };

  useRealtimeSubscription(['allocations', 'donations', 'beneficiary_donors', 'sponsor_relationships', 'beneficiary_services', 'impact_stories', 'sponsorship_updates', 'visit_requests', 'beneficiary_uploads', 'managed_documents'].map(table => ({ table, orgId, enabled: !!donorId, queryKeys: [['donor-portal'], ...['donor-account', 'donor-beneficiaries', 'donor-allocations', 'donor-intents', 'donor-pools', 'donor-impact-stories', 'donor-documents', 'donor-shared-beneficiary-documents', 'donor-enrollments'].map(key => [key])] })));

  /* ------------------------------------------------------------------ */
  /* Totals: allocations first, committed intents / recorded gifts as     */
  /* the live fallback so real funding never reads as zero.               */
  /* ------------------------------------------------------------------ */
  const { data: receivedDonations = [], dataUpdatedAt: receivedUpdatedAt } = useQuery({
    queryKey: ['donor-portal', 'received', donorId, currency, period], enabled: !!donorId && !!access?.money,
    queryFn: async () => {
      const { data, error } = await sb.from('donations').select('id, amount, currency, status, fx_snapshot, completed_at, created_at').eq('donor_account_id', donorId).eq('organization_id', orgId);
      if (error) portalError(error);
      return (data || []).filter(receivedContribution);
    }, ...commonOpts,
  });
  const totals = useMemo(() => {
    const received = receivedRows(receivedDonations, sponsorshipReceipts);
    const committed = donationIntents.map((i: any) => ({ amount: i.committed_amount, currency: i.committed_currency, fx_snapshot: i.fx_snapshot }));
    const activeAllocations = (donorAllocations || []).filter((a: any) => !EXCLUDED_ALLOCATION_STATUSES.includes((a.status || '').toLowerCase()));
    return {
      committed: transactionTotal(committed, currency), received: transactionTotal(received, currency),
      allocated: allocationTotal(activeAllocations, currency),
      receivedNotAllocated: received.some(r => Number(r.amount) > 0) && !activeAllocations.some((a: any) => Number(a.amount_native) > 0),
    };
  }, [receivedDonations, sponsorshipReceipts, donationIntents, donorAllocations, currency]);

  const fetchBeneficiaryAcademics = async (beneficiaryId: string) => {
    const { data, error } = await supabase
      .from('beneficiary_academics')
      .select('*')
      .eq('beneficiary_id', beneficiaryId)
      .order('academic_year', { ascending: false });
    if (error) portalError(error);
    return data || [];
  };

  const fetchBeneficiaryProgression = async (beneficiaryId: string) => {
    const { data, error } = await supabase
      .from('beneficiary_progression_history')
      .select('*')
      .eq('beneficiary_id', beneficiaryId)
      .order('progression_date', { ascending: false });
    if (error) portalError(error);
    return data || [];
  };

  const fetchBeneficiaryUpdates = async (beneficiaryId: string) => {
    const { data, error } = await sb
      .from('sponsorship_updates')
      .select('*')
      .eq('beneficiary_id', beneficiaryId)
      .eq('visible_to_donor', true)
      .not('approved_at', 'is', null)
      .is('deleted_at', null)
      .order('created_at', { ascending: false });
    if (error) portalError(error);
    return data || [];
  };

  const fetchFundedNeeds = async (beneficiaryId: string) => {
    const { data, error } = await sb.rpc('get_donor_funded_needs', { _beneficiary: beneficiaryId });
    if (error) portalError(error);
    return (data || []) as { need_type_id: string; need_name: string; need_status: string | null }[];
  };

  const fetchSharedUploads = async (beneficiaryId: string) => {
    const { data, error } = await sb
      .from('beneficiary_uploads')
      .select('id, document_name, document_type, description, file_url, shared_at, created_at')
      .eq('beneficiary_id', beneficiaryId)
      .eq('share_with_sponsor', true)
      .not('shared_at', 'is', null)
      .order('shared_at', { ascending: false })
      .limit(12);
    if (error) portalError(error);
    return data || [];
  };

  const getDocumentDownloadUrl = async (fileUrl: string) => {
    const path = fileUrl.replace(/^.*\/managed-documents\//, '');
    const { data, error } = await supabase.storage
      .from('managed-documents')
      .createSignedUrl(path, 300);
    if (error) portalError(error);
    await logActivity(DONOR_ACTIVITY.DOCUMENT_DOWNLOAD, path);
    return data?.signedUrl || null;
  };

  /** Short-lived signed URL for a beneficiary document + audit log of the access. */
  const getSharedDocumentUrl = async (doc: any) => {
    const path = String(doc.file_url || '').replace(/^.*\/beneficiary-documents\//, '');
    const { data, error } = await supabase.storage
      .from('beneficiary-documents')
      .createSignedUrl(path, 300);
    if (error) portalError(error);
    const { error: auditError } = await sb.rpc('log_donor_document_access', { _id: doc.id });
    if (auditError) portalError(auditError);
    await logActivity(DONOR_ACTIVITY.DOCUMENT_DOWNLOAD, doc.id);
    return data?.signedUrl || null;
  };

  return {
    donorAccount,
    access,
    logActivity,
    currency,
    org,
    sponsoredBeneficiaries,
    enrollments,
    programmes,
    activeEnrollments,
    milestones,
    correspondence,
    donorDocuments,
    sharedBeneficiaryDocuments,
    donorAllocations,
    donationIntents,
    donorPools,
    impactStories,
    totals,
    receivedDonations,
    sponsorshipReceipts,
    updatePreferredCurrency,
    sendCorrespondence,
    fetchBeneficiaryAcademics,
    fetchBeneficiaryProgression,
    fetchBeneficiaryUpdates,
    fetchFundedNeeds,
    fetchSharedUploads,
    getDocumentDownloadUrl,
    getSharedDocumentUrl,
    isLoading: accountLoading || accessLoading || (!!(access?.children || access?.money) && beneficiariesLoading),
    documentsLoading,
    allocationsLoading,
    storiesLoading,
    isDonor: !!donorAccount,
    lastUpdatedAt: Math.min(...[accountUpdatedAt, beneficiariesUpdatedAt, allocationsUpdatedAt, receivedUpdatedAt].filter(Boolean)),
    refetchAll: invalidateDonorKeys,
  };
}
