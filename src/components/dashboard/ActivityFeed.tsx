import { HandCoins, UserPlus } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { groupedFundingActivity, type FundingDonation, type FundingReceipt } from '@/lib/adminDashboard';

/** Uses exactly the received contribution records shown in dashboard funding; unpaid relationships are not donations. */
export function ActivityFeed({ donations, receipts, recentAdded = 0 }: { donations: FundingDonation[]; receipts: FundingReceipt[]; recentAdded?: number }) {
  const groups = groupedFundingActivity(donations, receipts);
  return <ul className="divide-y">{recentAdded > 0 && <li className="flex items-start gap-3 py-3 text-sm"><UserPlus className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><p>{recentAdded} beneficiary records added this week</p></li>}{groups.map(g => <li key={g.donor} className="flex items-start gap-3 py-3"><HandCoins className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><div><p className="text-sm">{g.count} {g.count === 1 ? 'contribution' : 'contributions'} received from {g.donor}</p><p className="mt-1 text-xs text-muted-foreground">Last {formatDistanceToNow(new Date(g.time), { addSuffix: true })}</p></div></li>)}</ul>;
}
