import { DONOR_MONEY_DEFINITIONS } from '@/lib/donorMoney';

interface Props { totals: { committed: string; received: string; allocated: string; receivedNotAllocated: boolean } }
export function DonorFinancialSummary({ totals }: Props) {
  return <section aria-label="Donor funding totals" className="space-y-3">
    <div className="grid gap-4 sm:grid-cols-3 border-b pb-5">
      {(['committed', 'received', 'allocated'] as const).map(term => <div key={term}>
        <p title={DONOR_MONEY_DEFINITIONS[term]} className="text-sm text-muted-foreground capitalize underline decoration-dotted underline-offset-4">{term}</p>
        <p className="text-xl font-semibold break-words">{totals[term]}</p>
      </div>)}
    </div>
    {totals.receivedNotAllocated && <p className="text-sm text-muted-foreground">{totals.received} received, not yet allocated to programmes.</p>}
  </section>;
}