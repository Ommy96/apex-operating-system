import { ReactNode, useEffect, useRef, useState } from 'react';
import { LucideIcon } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { useAuth } from '@/hooks/useAuth';
import { readUiPreference, writeUiPreference } from '@/lib/uiPreferences';

interface FoldSectionProps {
  title: string;
  icon?: LucideIcon;
  summary?: string;
  defaultOpen?: boolean;
  id: string;
  hasError?: boolean;
  unread?: boolean;
  children: ReactNode;
}
export function FoldSection({ title, icon: Icon, summary, defaultOpen = false, id, hasError = false, unread = false, children }: FoldSectionProps) {
  const { user } = useAuth();
  const key = `apex-fold:${user?.id ?? 'anon'}:${id}`;
  const [open, setOpen] = useState(() => readUiPreference(key, defaultOpen));
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => { setOpen(readUiPreference(key, defaultOpen)); }, [key, defaultOpen]);
  useEffect(() => {
    const reveal = () => {
      const hash = decodeURIComponent(window.location.hash.slice(1));
      const tab = new URLSearchParams(window.location.search).get('tab');
      if (hasError || unread || root.current?.querySelector('[aria-invalid="true"], [data-validation-error]') || hash === id || tab === id || (hash && root.current?.querySelector(`[id="${CSS.escape(hash)}"]`))) setOpen(true);
    };
    reveal();
    window.addEventListener('hashchange', reveal);
    const observer = new MutationObserver(() => {
      if (root.current?.querySelector('[aria-invalid="true"], [data-validation-error]')) setOpen(true);
    });
    if (root.current) observer.observe(root.current, { subtree: true, attributes: true, childList: true, attributeFilter: ['aria-invalid', 'data-validation-error'] });
    return () => { observer.disconnect(); window.removeEventListener('hashchange', reveal); };
  }, [id, hasError, unread]);
  return <div ref={root} id={id} className="fold-section min-w-0">
    <Accordion type="single" collapsible value={open ? id : ''} onValueChange={value => { const next = value === id; setOpen(next); writeUiPreference(key, next); }}>
      <AccordionItem value={id}>
        <AccordionTrigger className="gap-3 text-left"><span className="flex min-w-0 items-center gap-2">{Icon && <Icon className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />}<span>{title}{!open && summary && <span className="ml-2 text-xs font-normal text-muted-foreground">· {summary}</span>}</span></span></AccordionTrigger>
        <AccordionContent forceMount className="fold-content">{children}</AccordionContent>
      </AccordionItem>
    </Accordion>
  </div>;
}
