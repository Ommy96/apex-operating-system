import { ReactNode, useEffect, useId, useState } from 'react';
import { ChevronDown, LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { readUiPreference, writeUiPreference } from '@/lib/uiPreferences';

export function NavigationGroup({ label, icon: Icon, userId, active, collapsed, single, children, railContent }: { label: string; icon: LucideIcon; userId?: string; active: boolean; collapsed: boolean; single: boolean; children: ReactNode; railContent?: ReactNode }) {
  const key = `apex-nav:${userId ?? 'anon'}:${label}`;
  const [preferred, setPreferred] = useState(() => readUiPreference(key));
  const id = useId();
  useEffect(() => { setPreferred(readUiPreference(key)); }, [key]);
  const open = active || preferred || single;
  const change = (next: boolean) => { setPreferred(next); writeUiPreference(key, next); };
  if (collapsed && !single) return <Popover><Tooltip><TooltipTrigger asChild><PopoverTrigger asChild><Button variant="ghost" size="icon" aria-label={label} className="w-full text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground"><Icon strokeWidth={1.75} /></Button></PopoverTrigger></TooltipTrigger><TooltipContent side="right">{label}</TooltipContent></Tooltip><PopoverContent side="right" align="start" className="navigation-flyout w-64 text-popover-foreground"><p className="mb-2 text-xs font-semibold text-popover-foreground">{label}</p>{railContent ?? children}</PopoverContent></Popover>;
  return <div className="mt-3 first:mt-0">
    {!single && !collapsed && <Button variant="ghost" onClick={() => change(!open)} aria-expanded={open} aria-controls={id} onKeyDown={event => { if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); change(event.key === 'ArrowRight'); } }} className="h-8 w-full justify-start gap-2 px-2 text-[13px] font-semibold text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-foreground"><Icon className="h-4 w-4" strokeWidth={1.75} /><span className="flex-1 text-left">{label}</span><ChevronDown className={open ? 'rotate-180 transition-transform motion-reduce:transition-none' : 'transition-transform motion-reduce:transition-none'} /></Button>}
    {open && <div id={id} className={!single && !collapsed ? 'navigation-group-items mt-1' : 'mt-1'}>{children}</div>}
  </div>;
}
