import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useAuth } from './useAuth';
import { useDonorPortal } from './useDonorPortal';
import { landingDates, type LandingPeriod } from '@/lib/donorLanding';
import type { DonorOverview } from '@/lib/donorOverview';
import type { PeriodReport } from '@/lib/donorPeriodReport';

export interface LandingUpdate { id: string; title: string; content: string; update_type: string; date: string }
export interface LandingRequest { id: string; request_kind: string; status: string; purpose: string; date: string; scheduled_date: string | null; answered_at: string | null; approved_response: string | null }
export interface DonorContact { organization: string; general_email: string | null; name: string | null; role: string | null; email: string | null; phone: string | null; term_months: number | null }
async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await (supabase as any).rpc(name, args);
  if (error) { toast.error(error.message); throw error; }
  return data as T;
}
export function useDonorLanding(period: LandingPeriod) {
  const { user } = useAuth();
  const portal = useDonorPortal();
  const account = portal.donorAccount?.id;
  const contact = useQuery({ queryKey: ['donor-portal', 'contact', account, user?.id], enabled: !!account,
    queryFn: () => rpc<DonorContact>('get_donor_contact', { _account: account }), staleTime: 30_000 });
  const dates = landingDates(period, new Date(), contact.data?.term_months ?? null);
  const overview = useQuery({ queryKey: ['donor-portal', 'landing', account, user?.id, dates.start, dates.end], enabled: !!account,
    queryFn: () => rpc<DonorOverview>('get_donor_landing_overview', { _account: account, _start: dates.start, _end: dates.end }), staleTime: 30_000 });
  const report = useQuery({ queryKey: ['donor-portal', 'landing-money', account, user?.id, dates.start, dates.end], enabled: !!account && !!portal.access?.money_summary,
    queryFn: () => rpc<PeriodReport>('get_donor_period_report', { _account: account, _scope: 'portfolio', _target: null, _start: dates.start, _end: dates.end }), staleTime: 30_000 });
  const results = useQuery({ queryKey: ['donor-portal', 'landing-results', account, user?.id, dates.start, dates.end], enabled: !!account && !!portal.access?.impact,
    queryFn: () => rpc<any[]>('get_donor_results', {}), staleTime: 30_000 });
  const activity = useQuery({ queryKey: ['donor-portal', 'landing-activity', account, user?.id], enabled: !!account,
    queryFn: () => rpc<{ updates: LandingUpdate[]; requests: LandingRequest[] }>('get_donor_landing_activity', { _account: account }), staleTime: 30_000 });
  // Server session_id makes retries/StrictMode/reloads idempotent; cache never writes on ordinary refresh.
  const seen = useQuery({ queryKey: ['donor-portal-session', 'last-seen', account, user?.id], enabled: !!account,
    queryFn: () => rpc<{ previous: string | null }>('touch_donor_last_seen', { _account: account }), staleTime: Infinity, gcTime: Infinity, refetchOnWindowFocus: false, refetchOnReconnect: false });
  return { ...portal, dates, overview, report, activity, seen, contact, results };
}
