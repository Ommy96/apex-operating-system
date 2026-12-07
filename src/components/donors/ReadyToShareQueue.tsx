import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useOrganization } from '@/hooks/useOrganization';
import { ensureWritten } from '@/lib/settingsWrite';
import { SHARE_KIND, STORY_PUBLISHED, documentShareable, storyReady, type ShareKind } from '@/lib/shareQueue';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const sb = supabase as any;
interface QueueItem { key: string; id: string; kind: ShareKind; title: string; date: string | null }
const KIND_LABEL: Record<ShareKind, string> = { update: 'Update', document: 'Document', story: 'Story' };

export function ReadyToShareQueue() {
  const { currentOrganization } = useOrganization();
  const orgId = currentOrganization?.organization_id;
  const qc = useQueryClient();
  const [donorId, setDonorId] = useState<string>('');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [sharing, setSharing] = useState(false);

  const donors = useQuery({
    queryKey: ['share-queue', 'donors', orgId], enabled: !!orgId,
    queryFn: async () => {
      const { data, error } = await sb.from('donor_accounts').select('id, donor_name, donor_type').eq('organization_id', orgId).eq('is_active', true).order('donor_name');
      if (error) { toast.error(`Could not load donors: ${error.message}`); throw error; }
      return data || [];
    },
  });
  const activeDonor = donorId || donors.data?.[0]?.id || '';

  const items = useQuery({
    queryKey: ['share-queue', 'items', orgId, activeDonor], enabled: !!orgId && !!activeDonor,
    queryFn: async (): Promise<QueueItem[]> => {
      const ids: string[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await sb.from('sponsor_relationships').select('beneficiary_id').eq('donor_account_id', activeDonor).eq('organization_id', orgId).eq('status', 'active').is('ended_on', null).range(from, from + 999);
        if (error) { toast.error(`Could not load sponsorships: ${error.message}`); throw error; }
        ids.push(...(data || []).map((r: any) => r.beneficiary_id));
        if ((data || []).length < 1000) break;
      }
      if (!ids.length) return [];
      const out: QueueItem[] = [];
      for (let i = 0; i < ids.length; i += 150) {
        const chunk = ids.slice(i, i + 150);
        const [u, d, s] = await Promise.all([
          sb.from('sponsorship_updates').select('id, title, approved_at').in('beneficiary_id', chunk).eq('visible_to_donor', false).not('approved_at', 'is', null).is('deleted_at', null),
          sb.from('beneficiary_uploads').select('id, document_name, document_type, created_at').in('beneficiary_id', chunk).eq('share_with_sponsor', false),
          sb.from('impact_stories').select('id, title, status, approved_at, consent_checked').in('beneficiary_id', chunk).is('deleted_at', null),
        ]);
        for (const r of [u, d, s]) if (r.error) { toast.error(`Could not load items: ${r.error.message}`); throw r.error; }
        (u.data || []).forEach((x: any) => out.push({ key: `u-${x.id}`, id: x.id, kind: SHARE_KIND.UPDATE, title: x.title || 'Update', date: x.approved_at }));
        (d.data || []).filter((x: any) => documentShareable(x.document_type)).forEach((x: any) => out.push({ key: `d-${x.id}`, id: x.id, kind: SHARE_KIND.DOCUMENT, title: x.document_name || 'Document', date: x.created_at }));
        (s.data || []).filter(storyReady).forEach((x: any) => out.push({ key: `s-${x.id}`, id: x.id, kind: SHARE_KIND.STORY, title: x.title, date: x.approved_at }));
      }
      return out;
    },
  });

  const list = items.data || [];
  const allPicked = list.length > 0 && list.every((i) => picked.has(i.key));
  const chosen = useMemo(() => list.filter((i) => picked.has(i.key)), [list, picked]);

  const share = async () => {
    setSharing(true);
    try {
      const byKind = (k: ShareKind) => chosen.filter((i) => i.kind === k).map((i) => i.id);
      const now = new Date().toISOString();
      const ups = byKind(SHARE_KIND.UPDATE), docs = byKind(SHARE_KIND.DOCUMENT), stories = byKind(SHARE_KIND.STORY);
      if (ups.length) ensureWritten(await sb.from('sponsorship_updates').update({ visible_to_donor: true }).in('id', ups).select('id'), 'Sharing updates');
      if (docs.length) ensureWritten(await sb.from('beneficiary_uploads').update({ share_with_sponsor: true }).in('id', docs).select('id'), 'Sharing documents');
      if (stories.length) ensureWritten(await sb.from('impact_stories').update({ status: STORY_PUBLISHED, published_at: now }).in('id', stories).select('id'), 'Publishing stories');
      toast.success(`${chosen.length} ${chosen.length === 1 ? 'item' : 'items'} shared with the donor`);
      setPicked(new Set());
      qc.invalidateQueries({ queryKey: ['share-queue'] });
    } catch (e: any) {
      toast.error(`Could not share: ${e?.message || 'unknown error'}`);
    } finally { setSharing(false); }
  };

  return (
    <Card><CardContent className="space-y-4 p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Ready to share</h2>
          <p className="text-sm text-muted-foreground">Approved updates, shareable documents and consent-checked stories for children this donor sponsors. Totals and counts are shown to donors automatically.</p>
        </div>
        <Select value={activeDonor} onValueChange={(v) => { setDonorId(v); setPicked(new Set()); }}>
          <SelectTrigger className="w-[240px]" aria-label="Donor"><SelectValue placeholder="Choose a donor" /></SelectTrigger>
          <SelectContent>{(donors.data || []).map((d: any) => <SelectItem key={d.id} value={d.id}>{d.donor_name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {items.isLoading || donors.isLoading ? <Skeleton className="h-32" /> : !list.length ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Nothing waiting. Items appear here once an update is approved, a shareable document is uploaded, or a story is approved with consent checked.</p>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={allPicked} onCheckedChange={(v) => setPicked(v ? new Set(list.map((i) => i.key)) : new Set())} /> Select all ({list.length})</label>
            <Button disabled={!chosen.length || sharing} onClick={share}>{sharing ? 'Sharing…' : `Share with donor (${chosen.length})`}</Button>
          </div>
          <ul className="divide-y rounded-lg border">
            {list.map((i) => (
              <li key={i.key} className="flex items-center gap-3 p-3 text-sm">
                <Checkbox aria-label={`Select ${i.title}`} checked={picked.has(i.key)} onCheckedChange={(v) => { const n = new Set(picked); v ? n.add(i.key) : n.delete(i.key); setPicked(n); }} />
                <Badge variant="outline">{KIND_LABEL[i.kind]}</Badge>
                <span className="min-w-0 flex-1 truncate">{i.title}</span>
                {i.date && <span className="text-xs text-muted-foreground">{format(new Date(i.date), 'd MMM yyyy')}</span>}
              </li>
            ))}
          </ul>
        </>
      )}
    </CardContent></Card>
  );
}
