import { useEffect, useMemo, useState } from 'react';
import { Search, X, UserRound } from 'lucide-react';
import { Command, CommandEmpty, CommandGroup, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { findMatch, matchPeople, programmeChipClass } from '@/lib/donorPortalDisplay';
import { useInViewSignedPhoto } from './DonorPortrait';
import { cn } from '@/lib/utils';

export interface SearchPerson {
  id: string;
  name: string;
  consented: boolean;
  photoUrl: string | null;
  age: number | null;
  code: string | null;
  programmes: { id: string; name: string }[];
  searchTerms: (string | null | undefined)[];
}

function Highlight({ text, query }: { text: string; query: string }) {
  const m = findMatch(text, query);
  if (!m) return <>{text}</>;
  return <>{text.slice(0, m[0])}<mark className="rounded-sm bg-donor-warm/15 px-0.5 font-semibold text-donor-heading">{text.slice(m[0], m[1])}</mark>{text.slice(m[1])}</>;
}

function Thumb({ person }: { person: SearchPerson }) {
  const { ref, src, markFailed } = useInViewSignedPhoto(person.consented ? person.photoUrl : null, person.consented);
  const initials = person.consented ? person.name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() : '';
  return (
    <div ref={ref} className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full border border-border bg-muted text-xs font-semibold text-donor-heading">
      {src ? <img src={src} alt="" onError={markFailed} className="h-full w-full object-cover" />
        : initials || <UserRound aria-hidden="true" className="h-4 w-4 text-muted-foreground" />}
    </div>
  );
}

/** Live-suggestion search over the already-loaded list; filters locally, never per-keystroke queries. */
export function BeneficiarySearchCombobox({ people, value, onValueChange, onSelect, placeholder = 'Search by name or code', label = 'Search sponsored beneficiaries' }: {
  people: SearchPerson[]; value: string; onValueChange: (v: string) => void; onSelect: (id: string) => void; placeholder?: string; label?: string;
}) {
  const [open, setOpen] = useState(false);
  const debounced = useDebouncedValue(value, 150);
  const results = useMemo(() => matchPeople(people, debounced, 8), [people, debounced]);
  const [active, setActive] = useState('');
  useEffect(() => { if (!value) setOpen(false); }, [value]);
  useEffect(() => { setActive(results[0]?.id ?? ''); }, [results]);

  return (
    <Command shouldFilter={false} value={active} onValueChange={setActive} className="overflow-visible bg-transparent">
      <Popover open={open && !!debounced.trim()} onOpenChange={setOpen}>
        <PopoverAnchor asChild>
          <div className="relative">
            <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={value}
              onChange={(e) => { onValueChange(e.target.value); setOpen(true); }}
              onFocus={() => value && setOpen(true)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); return; }
                if (!results.length) return;
                const i = Math.max(0, results.findIndex((r) => r.id === active));
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                  e.preventDefault(); e.stopPropagation(); setOpen(true);
                  setActive(results[(i + (e.key === 'ArrowDown' ? 1 : results.length - 1)) % results.length].id);
                } else if (e.key === 'Enter' && open) {
                  e.preventDefault(); e.stopPropagation();
                  onSelect(results[i].id); setOpen(false);
                }
              }}
              placeholder={placeholder}
              aria-label={label}
              role="combobox"
              aria-expanded={open}
              aria-autocomplete="list"
              className="flex min-h-[44px] w-full rounded-md border border-input bg-card pl-9 pr-10 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            {value && (
              <button type="button" onClick={() => onValueChange('')} aria-label="Clear search"
                className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </PopoverAnchor>
        <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] min-w-[280px] p-0"
          onOpenAutoFocus={(e) => e.preventDefault()} onInteractOutside={(e) => { if ((e.target as HTMLElement)?.closest?.('[cmdk-root]')) e.preventDefault(); }}>
          <CommandList className="max-h-80">
            <CommandEmpty className="py-6 text-center text-sm text-muted-foreground">No matches for '{debounced.trim()}'</CommandEmpty>
            {results.length > 0 && (
              <CommandGroup>
                {results.map((p) => (
                  <CommandItem key={p.id} value={p.id} onSelect={() => { onSelect(p.id); setOpen(false); }} className="gap-3 py-2">
                    <Thumb person={p} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-donor-heading"><Highlight text={p.name} query={debounced} /></p>
                      <p className="text-xs text-muted-foreground">
                        {[p.age != null && `${p.age} years`, p.code && <Highlight key="c" text={p.code} query={debounced} />].filter(Boolean).map((x, i) => <span key={i}>{i > 0 && ' · '}{x}</span>)}
                      </p>
                      {p.programmes.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {p.programmes.map((g) => <span key={g.id} className={cn('rounded-full border px-2 py-0.5 text-[11px] font-medium', programmeChipClass(g.id))}>{g.name}</span>)}
                        </div>
                      )}
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </PopoverContent>
      </Popover>
    </Command>
  );
}
