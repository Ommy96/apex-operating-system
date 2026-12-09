import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowRight } from 'lucide-react';
import { balanceValue, formatTotals, totalsOf, spendingByPurpose, inPeriod, type PeriodReport } from '@/lib/donorPeriodReport';

export function DonorLandingMoney({ report, currency, period, loading, onOpen }: { report?: PeriodReport; currency: string; period: { start: string; end: string }; loading?: boolean; onOpen?: () => void }) {
  if (loading) return <Skeleton className="h-48" />;
  if (!report?.sections.money || !report.money) return null;
  const m = report.money;
  const rows = [m.received, m.allocated, m.spent];
  if (!rows.some(list => list.some(r => inPeriod(r.date, period.start, period.end)))) return null;
  const labels = ['Received', 'Allocated', 'Spent'];
  const purposeMaximum = Math.max(1,...spendingByPurpose(m.spent,currency,period).map(p => p.total.get(currency.toUpperCase()) || 0));
  const purposes = spendingByPurpose(m.spent, currency, period);
  return <section className="space-y-4 border-t border-border pt-5">
    <h2 className="text-lg font-semibold text-donor-heading">Your money at a glance</h2>
    <p className="text-sm text-donor-secondary">{m.spent_basis === 'programme_wide' ? 'Spending is programme-wide, not only from your contributions.' : 'Spending recorded for your sponsored child.'}</p>
    <dl className="grid grid-cols-2 gap-4">{rows.map((list, i) => {
      const values = totalsOf(list, currency, period);
      return <div key={labels[i]}><dt className="text-sm text-donor-secondary">{labels[i]}</dt><dd className="mt-1 break-words font-semibold text-donor-heading">{values.size ? formatTotals(values) : '—'}</dd></div>;
    })}<div><dt className="text-sm text-donor-secondary">Balance</dt><dd className="mt-1 break-words font-semibold text-donor-heading">{balanceValue(m.allocated, m.spent, m.spent_basis, currency, period)}</dd></div></dl>
    {purposes.some(p => p.total.size) && <ul className="space-y-2">{purposes.filter(p => p.total.size).map(p => <li key={p.purpose} className="space-y-2 text-sm"><div className="flex flex-wrap justify-between gap-2"><span className="text-donor-secondary">{p.purpose}</span><span className="font-medium text-donor-heading">{formatTotals(p.total)}</span></div>{p.total.has(currency.toUpperCase()) && <progress className="h-2 w-full accent-primary" max={purposeMaximum} value={p.total.get(currency.toUpperCase())} aria-label={p.purpose} />}</li>)}</ul>}
    {onOpen && <Button variant="link" className="h-auto p-0 text-donor-link" onClick={onOpen}>See where your money went <ArrowRight className="ml-2 h-4 w-4" /></Button>}
  </section>;
}
