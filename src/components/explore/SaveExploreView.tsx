import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useExploreViews } from '@/hooks/useExplore';
import { SHARE, SHARE_LABELS, type ExploreSpec, type ShareLevel } from '@/lib/explore';
import { ExploreSelect } from './ExploreControls';

export function SaveExploreView({ spec, viewId, onSaved, onClose }: { spec: ExploreSpec; viewId?: string; onSaved: (id: string) => void; onClose: () => void }) {
  const views = useExploreViews();
  const existing = views.views.find(v => v.id === viewId && v.user_id === views.userId);
  const [name, setName] = useState(existing?.name ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [share, setShare] = useState<ShareLevel>(existing?.shared_with ?? SHARE.me);
  return <Dialog open onOpenChange={v => { if (!v && !views.save.isPending) onClose(); }}><DialogContent><DialogHeader><DialogTitle>{existing ? 'Update saved view' : 'Save view'}</DialogTitle></DialogHeader>
    <div className="space-y-4"><div className="space-y-1.5"><label htmlFor="view-name" className="text-sm">Name</label><Input id="view-name" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Attendance by sex and county" maxLength={120} autoFocus /></div>
      <div className="space-y-1.5"><label htmlFor="view-description" className="text-sm">Description</label><Textarea id="view-description" value={description} onChange={e => setDescription(e.target.value)} maxLength={600} /></div>
      <ExploreSelect label="Shared with" value={share} onChange={v => setShare(v as ShareLevel)} options={Object.values(SHARE).map(s => ({ key: s, label: SHARE_LABELS[s], group: '' }))} />
      <p className="text-xs text-muted-foreground">Sharing a view shares the question, not your access. Each person sees only the data their own role allows.</p>
    </div><DialogFooter><Button variant="ghost" disabled={views.save.isPending} onClick={onClose}>Cancel</Button><Button disabled={!name.trim()} loading={views.save.isPending} onClick={() => views.save.mutate({ id: existing?.id, name, description, shared_with: share, spec }, { onSuccess: id => { toast.success('View saved'); onSaved(id); onClose(); }, onError: e => toast.error((e as Error).message) })}>{existing ? 'Update view' : 'Save view'}</Button></DialogFooter>
  </DialogContent></Dialog>;
}
