import { confirmSuccess } from "@/lib/confirmSuccess";
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import * as XLSX from 'xlsx';
import { toast } from 'sonner';
import { FileDown, FileSpreadsheet } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useDonorPortal } from '@/hooks/useDonorPortal';
import { DONOR_ACTIVITY, sameValue } from '@/lib/donorTeam';
import { reportFileName, REPORT_SCOPE, type PeriodReport } from '@/lib/donorPeriodReport';
import { buildReportModel } from '@/lib/donorPeriodReportModel';
import { reportPdf, reportWorkbook } from '@/lib/donorPeriodReportExport';
import { generateSponsorProfile } from '@/lib/sponsorProfileData';
import { DONOR_MONEY_DEFINITIONS } from '@/lib/donorMoney';

interface Props { donorAccountId: string; scope: 'portfolio' | 'programme' | 'beneficiary'; targetId?: string | null; periodStart: string; periodEnd: string; currency: string; programmeName?: string }

const TILE_TERMS: Record<string, keyof typeof DONOR_MONEY_DEFINITIONS> = { Received: 'received', Allocated: 'allocated', Spent: 'spent', Balance: 'balance' };

/** Period report: what happened with the money and what changed between two dates. Built only from the donor-safe server report. */
export function DonorPeriodReport({ donorAccountId, scope, targetId, periodStart, periodEnd, currency, programmeName }: Props) {
  const { logActivity } = useDonorPortal() as any;
  const [busy, setBusy] = useState(false);
  const q = useQuery({
    queryKey: ['donor-period-report', donorAccountId, scope, targetId, periodStart, periodEnd],
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc('get_donor_period_report', { _account: donorAccountId, _scope: scope, _target: targetId ?? null, _start: periodStart, _end: periodEnd });
      if (error) { toast.error(`Could not build the report: ${error.message}`); throw error; }
      return data as PeriodReport;
    },
  });
  const model = useMemo(() => (q.data ? buildReportModel(q.data, currency, programmeName) : null), [q.data, currency, programmeName]);

  if (q.isLoading) return <Skeleton className="h-64 w-full rounded-xl" />;
  if (q.error || !q.data || !model) return <p role="alert" className="text-sm text-destructive">This report could not be built.</p>;
  const r = q.data; const orgName = r.organization?.name || '';
  const fileBase = scope === REPORT_SCOPE.BENEFICIARY ? (r.subject?.name || 'Sponsored_child') : scope === REPORT_SCOPE.PROGRAMME ? (programmeName || 'Programme') : (r.donor_name || 'Portfolio');
  const isFinance = sameValue(r.role, 'finance') || sameValue(r.role, 'owner');

  const exportPdf = async () => {
    setBusy(true);
    try {
      reportPdf(model, orgName).save(reportFileName(fileBase, periodStart, periodEnd));
      await logActivity?.(DONOR_ACTIVITY.REPORT_DOWNLOAD, `${scope}:${targetId ?? 'all'}`);
      confirmSuccess({ title: 'Ready', detail: `${reportFileName(fileBase, periodStart, periodEnd)} downloaded` });
    } catch (e: any) { toast.error(`Could not export: ${e?.message || 'unknown error'}`); } finally { setBusy(false); }
  };
  const exportExcel = async () => {
    try {
      XLSX.writeFile(reportWorkbook(model), reportFileName(fileBase, periodStart, periodEnd).replace(/\.pdf$/, '.xlsx'));
      await logActivity?.(DONOR_ACTIVITY.REPORT_DOWNLOAD, `${scope}:${targetId ?? 'all'}:xlsx`);
      confirmSuccess({ title: 'Ready', detail: `${reportFileName(fileBase, periodStart, periodEnd).replace(/\.pdf$/, '.xlsx')} downloaded` });
    } catch (e: any) { toast.error(`Could not export: ${e?.message || 'unknown error'}`); }
  };
  const openProfile = async () => {
    if (!r.subject?.id) return;
    try { await generateSponsorProfile(r.subject.id); await logActivity?.(DONOR_ACTIVITY.PROFILE_DOWNLOAD, r.subject.id); }
    catch (e: any) { toast.error(`Could not download the profile: ${e?.message || 'unknown error'}`); }
  };

  return (
    <Card>
      <CardContent className="space-y-6 p-5 text-[15px]">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-donor-link">{orgName}</p>
            <h2 className="text-xl font-semibold text-donor-heading">{model.title}</h2>
            <p className="text-sm text-donor-secondary">{model.subtitle}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={exportPdf} loading={busy} disabled={busy}><FileDown className="mr-1.5 h-4 w-4" />Export PDF</Button>
            {isFinance && r.sections.money && <Button size="sm" variant="outline" onClick={exportExcel}><FileSpreadsheet className="mr-1.5 h-4 w-4" />Export Excel</Button>}
          </div>
        </header>

        {model.tiles.length > 0 && (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {model.tiles.map((t) => (
              <div key={t.label} className="rounded-xl bg-donor-inset p-3">
                <p className="text-sm text-donor-secondary underline decoration-dotted underline-offset-4" title={DONOR_MONEY_DEFINITIONS[TILE_TERMS[t.label]]}>{t.label}</p>
                <p className="mt-1 text-lg font-semibold text-donor-heading">{t.value}</p>
                <p className="text-xs text-donor-secondary">All time: {t.allTime}</p>
              </div>
            ))}
          </div>
        )}

        {model.sections.map((s) => (
          <section key={s.title} className="space-y-2">
            <h3 className="border-b pb-1 text-base font-semibold text-donor-heading">{s.title}</h3>
            {s.note && <p className="text-sm italic text-donor-secondary">{s.note}</p>}
            {s.rows.length === 0 ? <p className="text-sm text-donor-secondary">{s.empty}</p> : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-donor-secondary">{s.headers.map((h) => <th key={h} className="py-1.5 pr-3 font-medium">{h}</th>)}</tr></thead>
                  <tbody>{s.rows.map((row, i) => <tr key={i} className="border-t">{row.map((c, j) => <td key={j} className="py-1.5 pr-3 text-donor-heading">{c}</td>)}</tr>)}</tbody>
                </table>
              </div>
            )}
          </section>
        ))}

        {model.closing && (
          <p className="text-sm text-donor-secondary">
            {model.closing}{' '}
            <button type="button" className="font-medium text-donor-link underline" onClick={openProfile}>Download profile</button>
          </p>
        )}
      </CardContent>
    </Card>
  );
}
