import { toast } from '@/hooks/use-toast';
import { ToastAction } from '@/components/ui/toast';

export function confirmSuccess({ title, detail, undo }: { title: string; detail?: string; undo?: () => void }) {
  return toast({ title, description: detail, variant: 'success', duration: 5000,
    action: undo ? <ToastAction altText="Undo this action" onClick={undo}>Undo</ToastAction> : undefined,
  });
}
