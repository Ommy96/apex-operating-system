import { ReactNode } from 'react';
import { LucideIcon, MoreHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent } from '@/components/ui/dropdown-menu';

interface PageHeroHeaderProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  iconColorClass?: string;
  actions?: ReactNode;
  primaryAction?: ReactNode;
  breadcrumb?: ReactNode;
  attention?: ReactNode;
  summary?: ReactNode[];
  children?: ReactNode;
  reference?: ReactNode;
  stats?: { label: string; value: string | number; icon?: LucideIcon }[];
  variant?: 'default' | 'gradient';
}
export function PageHeroHeader({ title, description, icon: Icon, iconColorClass = 'text-primary', actions, primaryAction, breadcrumb, attention, summary, children, reference, stats }: PageHeroHeaderProps) {
  return <section className="page-shell mb-8 min-w-0 space-y-6">
    {breadcrumb && <div className="text-xs text-muted-foreground">{breadcrumb}</div>}
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
      <div className="flex min-w-0 items-start gap-3">
        {Icon && <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary/10"><Icon className={cn('h-5 w-5', iconColorClass)} strokeWidth={1.75} /></div>}
        <div className="min-w-0"><h1 className="text-2xl font-semibold leading-tight text-foreground">{title}</h1>{description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}</div>
      </div>
      {(primaryAction || actions) && <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
        {primaryAction}
        {primaryAction && actions ? <DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline" size="icon" aria-label="More actions" title="More actions"><MoreHorizontal /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><div className="flex flex-col gap-1 p-1">{actions}</div></DropdownMenuContent></DropdownMenu> : actions}
      </div>}
    </div>
    {attention && <div role="region" aria-label="Needs attention" className="border-l-2 border-warning bg-warning/10 px-4 py-3 text-sm">{attention}</div>}
    {!summary?.length && stats?.length ? <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{stats.slice(0, 4).map((stat, index) => <div key={index} className="min-w-0 border-l border-border pl-4"><div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">{stat.icon && <stat.icon className="h-4 w-4 shrink-0" />}<span>{stat.label}</span></div><div className="mt-1 text-xl font-semibold tabular-nums text-foreground">{stat.value}</div></div>)}</div> : null}
    {summary?.length ? <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{summary.slice(0, 4)}</div> : null}
    {children}
    {reference && <div className="border-t border-border pt-4">{reference}</div>}
  </section>;
}
