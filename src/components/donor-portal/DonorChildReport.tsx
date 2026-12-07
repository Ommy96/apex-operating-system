import { useRef, useState } from 'react';
import { differenceInYears, format } from 'date-fns';
import { FileDown, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { exportNodeToPdf } from '@/lib/pdfExport';
import { receivedRows, transactionTotal } from '@/lib/donorMoney';

/** One-child donor report built only from the donor-safe portal data (names already masked server-side). */
export function DonorChildReport({ person, programmes, organizationName, periodStart, periodEnd, showMoney, currency }: {
  person: any; programmes: { id: string; name: string }[]; organizationName?: string;
  periodStart: string; periodEnd: string; showMoney: boolean; currency: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);
  const b = person.beneficiary;
  const consented = !!b.consent_given && !!b.first_name;
  const name = consented ? b.display_name : 'A sponsored participant';
  const rows: [string, string | null][] = [
    ['Age', b.date_of_birth ? `${differenceInYears(new Date(), new Date(b.date_of_birth))}` : null],
    ['School', b.institution_name], ['Level / grade', [b.academic_level && String(b.academic_level).replace(/_/g, ' '), b.grade].filter(Boolean).join(' · ') || null],
    ['Programmes', programmes.map((p) => p.name).join(', ') || null],
    ['Favourite subject', b.favourite_subject],
    ['Hobbies', (b.hobbies_list || []).join(', ') || null], ['Interests', (b.interests || []).join(', ') || null],
    ['Wants to be', b.career_ambition],
    ['Sponsored since', person.started_on ? format(new Date(person.started_on), 'MMMM yyyy') : null],
    ...(showMoney ? [['Recorded contribution', person.receipts?.some((r: any) => Number(r.amount_received) > 0) ? transactionTotal(receivedRows([], person.receipts), currency) : null] as [string, string | null]] : []),
  ];
  const exportPdf = async () => {
    if (!ref.current) return;
    setExporting(true);
    try { await exportNodeToPdf(ref.current, `sponsorship-report-${(b.beneficiary_code || 'child').toString()}.pdf`); toast.success('PDF exported'); }
    catch (e: any) { toast.error(`Export failed: ${e?.message || 'unknown error'}`); }
    finally { setExporting(false); }
  };
  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={exportPdf} disabled={exporting}>
          {exporting ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <FileDown className="mr-1 h-4 w-4" />} Export PDF
        </Button>
      </div>
      <div ref={ref} className="space-y-4 rounded-lg border bg-card p-6">
        <div className="space-y-1 text-center">
          <h2 className="text-xl font-bold text-donor-heading">{organizationName || 'Organisation'}</h2>
          <h3 className="text-lg font-semibold text-donor-heading">Sponsorship report — {name}</h3>
          <p className="text-sm text-muted-foreground">Period: {periodStart} to {periodEnd}</p>
        </div>
        <dl className="divide-y divide-border">
          {rows.filter(([, v]) => v).map(([k, v]) => (
            <div key={k} className="grid grid-cols-[10rem_1fr] gap-4 py-2 text-sm">
              <dt className="text-muted-foreground">{k}</dt><dd className="text-foreground">{v}</dd>
            </div>
          ))}
        </dl>
        {consented && b.bio && <p className="whitespace-pre-line text-sm text-foreground">{b.bio}</p>}
      </div>
    </div>
  );
}
