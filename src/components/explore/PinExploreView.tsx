import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useExploreDashboards, useExplorePrograms } from '@/hooks/useExplore';
import { PLACEMENT, type Placement } from '@/lib/explore';
import { ExploreSelect } from './ExploreControls';

export function PinExploreView({ viewId, onClose }: { viewId: string; onClose: () => void }) {
  const boards = useExploreDashboards();
  const programs = useExplorePrograms();
  const [target, setTarget] = useState('');
  const [program, setProgram] = useState('');
  const [pending, setPending] = useState(false);
  const options = [
    ...boards.dashboards.filter(d => d.placement === PLACEMENT.custom).map(d => ({ key: d.id, label: d.name, group: 'Custom dashboards' })),
    { key: PLACEMENT.admin, label: 'Admin dashboard', group: 'Standard dashboards' },
    { key: PLACEMENT.program, label: 'Programme dashboard', group: 'Standard dashboards' },
  ];
  const pin = async () => {
    setPending(true);
    try {
      const id = target === PLACEMENT.admin || target === PLACEMENT.program
        ? await boards.ensurePlacement(target as Placement, target === PLACEMENT.program ? program : null, target === PLACEMENT.admin ? 'Admin pinned views' : `${programs.data?.find(p => p.id === program)?.name ?? 'Programme'} pinned views`)
        : target;
      await boards.pin.mutateAsync({ dashboardId: id, viewId });
      toast.success('View pinned to dashboard'); onClose();
    } catch (e) { toast.error((e as Error).message); } finally { setPending(false); }
  };
  return <Dialog open onOpenChange={v => { if (!v && !pending) onClose(); }}><DialogContent><DialogHeader><DialogTitle>Pin view to a dashboard</DialogTitle></DialogHeader>
    <ExploreSelect label="Dashboard" value={target} onChange={setTarget} options={options} emptyLabel="Choose a dashboard…" />
    {target === PLACEMENT.program && <ExploreSelect label="Programme" value={program} onChange={setProgram} options={(programs.data ?? []).map(p => ({ key: p.id, label: p.name, group: '' }))} emptyLabel="Choose a programme…" />}
    <p className="text-xs text-muted-foreground">The admin dashboard requires organisation-level access. Programme dashboards use your assigned scope. Share the saved view with the dashboard's audience so they can see it.</p>
    <DialogFooter><Button variant="ghost" onClick={onClose} disabled={pending}>Cancel</Button><Button loading={pending} disabled={!target || (target === PLACEMENT.program && !program)} onClick={() => { void pin(); }}>Pin view</Button></DialogFooter>
  </DialogContent></Dialog>;
}
