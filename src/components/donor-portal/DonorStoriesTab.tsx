import { useEffect, useState } from 'react';
import { useDonorLanding } from '@/hooks/useDonorLanding';
import { STORY_FILTER, VISIT_UPDATE_TYPES, type LandingPeriod } from '@/lib/donorLanding';
import { inPeriod } from '@/lib/donorPeriodReport';
import { sameValue } from '@/lib/donorTeam';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { DonorVisitRequestsTab } from './DonorVisitRequestsTab';
import { useLandingPhotos } from './DonorLandingPhotos';
import { format } from 'date-fns';
import { ArrowRight, X } from 'lucide-react';
export function DonorStoriesTab({ period, filter, since, focus, onFilter, onClearNew }: { period: LandingPeriod; filter: string; since?: string | null; focus?: string | null; onFilter: (filter: string) => void; onClearNew: () => void }) {
  const l = useDonorLanding(period);
  const [open,setOpen] = useState<{ id: string; title: string; content: string; date: string } | null>(null);
  const stories = (l.impactStories || []).map((s: any) => ({id:s.id,title:s.title,content:s.story_text,date:s.published_at,kind:STORY_FILTER.STORIES}));
  const updates = (l.activity.data?.updates || []).map(u => ({...u,kind:(VISIT_UPDATE_TYPES as readonly string[]).some(t => sameValue(u.update_type,t)) ? STORY_FILTER.VISITS : STORY_FILTER.UPDATES}));
  const responses = (l.activity.data?.requests || []).filter(r => r.approved_response && r.answered_at).map(r => ({id:r.id,title:r.request_kind.replace(/_/g,' '),content:r.approved_response || '',date:r.answered_at || r.date,kind:STORY_FILTER.VISITS}));
  const all = [...stories,...updates,...responses].sort((a,b) => new Date(b.date).getTime()-new Date(a.date).getTime());
  const items = all.filter(i => inPeriod(i.date,l.dates.start,l.dates.end) && (!since || new Date(i.date)>new Date(since)) && (sameValue(filter,STORY_FILTER.ALL) || sameValue(i.kind,filter)));
  useEffect(() => {
    if (!focus) return;
    const found = all.find(i => i.id===focus);
    if (found) setOpen(found);
    else { const request = l.activity.data?.requests.find(r => r.id===focus); if (request) setOpen({id:request.id,title:request.request_kind.replace(/_/g,' '),content:request.approved_response || request.purpose,date:request.date}); }
  },[focus,l.activity.data,l.impactStories]);
  const photos = useLandingPhotos(l.donorAccount?.id,l.impactStories || [],[]);
  return <div className="space-y-6">
    <div className="flex flex-wrap gap-2" aria-label="Story filters">{Object.entries({[STORY_FILTER.ALL]:'All',[STORY_FILTER.STORIES]:'Stories',[STORY_FILTER.VISITS]:'Visit reports',[STORY_FILTER.UPDATES]:'Updates'}).map(([key,label]) => <Button key={key} size="sm" variant={sameValue(filter,key) ? 'default':'outline'} onClick={() => onFilter(key)}>{label}</Button>)}{since && <Button variant="ghost" size="sm" onClick={onClearNew}>New since your last visit <X className="ml-2 h-4 w-4" /></Button>}</div>
    {l.activity.isLoading || l.storiesLoading ? <Skeleton className="h-48" /> : items.length ? <div className="grid gap-4 sm:grid-cols-2">{items.map(i => <Card key={i.id} className="overflow-hidden rounded-lg"><CardContent className="space-y-4 p-5">{photos.data?.find(p => p.key===i.id) && <img src={photos.data.find(p => p.key===i.id)?.url} alt={i.title} loading="lazy" className="aspect-[16/9] w-full rounded-lg object-cover" />}<Badge variant="secondary">{i.kind}</Badge><h2 className="text-lg font-semibold text-donor-heading">{i.title}</h2><p className="line-clamp-3 text-sm leading-relaxed text-donor-secondary">{i.content}</p><p className="text-sm text-donor-secondary">{format(new Date(i.date),'d MMM yyyy')}</p><Button variant="link" className="p-0 text-donor-link" onClick={() => setOpen(i)}>Read more <ArrowRight className="ml-2 h-4 w-4" /></Button></CardContent></Card>)}</div> : <p className="text-sm text-donor-secondary">No shared items in this period.</p>}
    {!since && l.access?.children && (sameValue(filter,STORY_FILTER.VISITS) || sameValue(filter,STORY_FILTER.ALL)) && l.donorAccount?.id && l.donorAccount?.organization_id && <DonorVisitRequestsTab donorAccountId={l.donorAccount.id} organizationId={l.donorAccount.organization_id} />}
    <Dialog open={!!open} onOpenChange={v => !v && setOpen(null)}><DialogContent className="donor-theme max-h-[85dvh] overflow-y-auto"><DialogHeader><DialogTitle>{open?.title}</DialogTitle><DialogDescription>{open?.date ? format(new Date(open.date),'d MMM yyyy') : ''}</DialogDescription></DialogHeader><p className="whitespace-pre-wrap text-sm leading-relaxed text-donor-heading">{open?.content}</p></DialogContent></Dialog>
  </div>;
}
