import { FoldSection } from "@/components/FoldSection";
import { confirmSuccess } from "@/lib/confirmSuccess";
import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { format, differenceInYears } from 'date-fns';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { GraduationCap, FileText, ShieldCheck, Sparkles, ImageOff, Download } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useDonorPortal } from '@/hooks/useDonorPortal';
import { useDonorFx } from '@/hooks/useDonorFx';
import { FxAmount } from './FxAmount';
import { toast } from 'sonner';
import { DonorPortrait, useInViewSignedPhoto } from './DonorPortrait';
import {
  CORRESPONDENCE_KIND_LETTER, CORRESPONDENCE_STATUS, DONOR_REQUEST_KIND, gradeChangeSince,
  isStatus, needStatusLabel, yearsSince,
} from '@/lib/donorProfile';
import { cn } from '@/lib/utils';
import { receivedRows, transactionTotal } from '@/lib/donorMoney';
import { programmeChipClass } from '@/lib/donorPortalDisplay';
import { DONOR_ACTIVITY } from '@/lib/donorTeam';
import { generateSponsorProfile } from '@/lib/sponsorProfileData';

function Chips({ items, label }: { items: string[]; label: string }) {
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label={label}>
      {items.map((c) => <li key={c} className="rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs text-donor-heading">{c}</li>)}
    </ul>
  );
}

type ActionKind = typeof DONOR_REQUEST_KIND[keyof typeof DONOR_REQUEST_KIND] | 'letter';

/**
 * Sponsor share mode, rendered in-app.
 * NEVER shows: surname, exact location (village/sub-county), guardian details,
 * contact details, sensitive life events or other donors' contributions.
 * Without photo consent: no photo, no name, no initials.
 */
export function SponsorBeneficiaryDetail({
  data, academics, progression, loading,
}: { data: any; academics: any[]; progression: any[]; loading: boolean }) {
  const b = data?.beneficiary;
  const {
    activeEnrollments, sharedBeneficiaryDocuments, getSharedDocumentUrl, currency, correspondence,
    fetchFundedNeeds, fetchBeneficiaryUpdates, fetchSharedUploads, sendCorrespondence, access, org, logActivity,
  } = useDonorPortal();
  const [downloading, setDownloading] = useState(false);
  const fx = useDonorFx(currency);
  const [action, setAction] = useState<ActionKind | null>(null);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const myEnrollments = useMemo(
    () => {
      const seen = new Set<string>();
      return (activeEnrollments || []).filter((e: any) => e.beneficiary_id === b?.id && !seen.has(e.program.id) && seen.add(e.program.id));
    },
    [activeEnrollments, b?.id],
  );
  const myDocs = useMemo(
    () => (sharedBeneficiaryDocuments || []).filter((d: any) => d.beneficiary_id === b?.id),
    [sharedBeneficiaryDocuments, b?.id],
  );

  const needsQ = useQuery({
    queryKey: ['donor-portal', 'funded-needs', b?.id],
    queryFn: () => fetchFundedNeeds(b.id),
    enabled: !!b?.id,
  });
  const updatesQ = useQuery({
    queryKey: ['donor-portal', 'latest-updates', b?.id],
    queryFn: async () => {
      const [updates, uploads] = await Promise.all([fetchBeneficiaryUpdates(b.id), fetchSharedUploads(b.id)]);
      const items = [
        ...updates.map((u: any) => ({ id: `u-${u.id}`, kind: 'update' as const, raw: u, category: u.update_type, title: u.title, date: u.approved_at || u.created_at, file: u.file_url })),
        ...uploads.map((u: any) => ({ id: `d-${u.id}`, kind: 'upload' as const, raw: u, category: u.document_type, title: u.document_name, date: u.shared_at || u.created_at, file: u.file_url })),
      ];
      return items.sort((x, y) => new Date(y.date).getTime() - new Date(x.date).getTime()).slice(0, 6);
    },
    enabled: !!b?.id,
  });

  if (!b) return null;

  const consented = !!b.consent_given;
  const name: string | null = consented ? (b.display_name && b.first_name ? b.display_name : null) : null;
  const programmeName = myEnrollments[0]?.program?.name || null;
  const age = b.date_of_birth ? differenceInYears(new Date(), new Date(b.date_of_birth)) : null;
  const birthday = b.date_of_birth ? format(new Date(b.date_of_birth), 'd MMMM') : null;
  const since = data.donation_date ? format(new Date(data.donation_date), 'MMMM yyyy') : null;
  const hobbies: string[] = Array.isArray(b.hobbies_list) ? b.hobbies_list : [];
  const interests: string[] = Array.isArray(b.interests) ? b.interests : [];
  const levelGrade = [b.academic_level && String(b.academic_level).replace(/_/g, ' ').replace(/^\w/, (c: string) => c.toUpperCase()), b.grade].filter(Boolean).join(' · ');
  const aboutRows: [string, React.ReactNode][] = ([
    ['School', b.institution_name],
    ['Level / grade', levelGrade || null],
    ['Favourite subject', b.favourite_subject],
    ['Hobbies', hobbies.length ? <Chips items={hobbies} label="Hobbies" /> : null],
    ['Interests', interests.length ? <Chips items={interests} label="Interests" /> : null],
    ['Strengths', b.personal_strengths],
    ['Wants to be', b.career_ambition],
  ] as [string, React.ReactNode][]).filter(([, v]) => v != null && v !== '');
  const years = yearsSince(data.donation_date);
  const gradeChange = gradeChangeSince(data.donation_date, b.grade, progression || []);
  const quote = consented
    ? (correspondence || []).find((c: any) => c.beneficiary_id === b.id && isStatus(c.status, CORRESPONDENCE_STATUS.APPROVED))
    : null;
  const subject = name || 'this participant';
  const placeLabel = b.county || null;

  const openDoc = async (doc: any) => {
    try {
      const url = await getSharedDocumentUrl(doc);
      if (url) window.open(url, '_blank', 'noopener');
      else toast.error('Could not open this document');
    } catch (e: any) {
      toast.error(`Could not open this document: ${e?.message || 'unknown error'}`);
    }
  };

  const submitAction = async () => {
    if (!action || !message.trim()) return;
    setSubmitting(true);
    try {
      if (action === 'letter') {
        await sendCorrespondence.mutateAsync({ beneficiaryId: b.id, message: message.trim(), kind: CORRESPONDENCE_KIND_LETTER });
        toast.success('Letter sent for review before it is passed on');
      } else {
        const { data: id, error } = await (supabase as any).rpc('create_donor_request', {
          _beneficiary: b.id, _kind: action, _purpose: message.trim(), _date: null,
        });
        if (error) throw error;
        if (!id) throw new Error('Request was not saved');
        confirmSuccess({ title: 'Request sent', detail: 'The field team will reply here' });
      }
      setMessage(''); setAction(null);
    } catch (e: any) {
      toast.error(`Could not send: ${e?.message || 'unknown error'}`);
    } finally {
      setSubmitting(false);
    }
  };

  const downloadProfile = async () => {
    setDownloading(true);
    try {
      await generateSponsorProfile(b.id);
      await logActivity(DONOR_ACTIVITY.PROFILE_DOWNLOAD, b.id);
      confirmSuccess({ title: 'Ready', detail: `${name || 'Sponsor'} profile downloaded` });
    } catch (e: any) {
      toast.error(`Could not download the profile: ${e?.message || 'unknown error'}`);
    } finally {
      setDownloading(false);
    }
  };

  const actionTitle = action === 'letter' ? `Write to ${subject}`
    : action === DONOR_REQUEST_KIND.VISIT_REPORT ? 'Request a visit report' : 'Request an update';

  return (
    <div className="donor-theme space-y-6 rounded-2xl p-4 sm:p-6">
      {/* Hero */}
      <section className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(300px,2fr)_3fr]">
        <DonorPortrait photoPath={b.photo_url} consented={consented} name={name} showReleaseBadge />

        <div className="flex min-w-0 flex-col gap-5">
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-[0.18em] text-donor-link">YOU HAVE SPONSORED</p>
            <h2 className="font-display text-3xl font-bold leading-tight tracking-tight text-donor-heading sm:text-[46px]">
              {name || `A participant in the ${programmeName || 'sponsorship'} programme`}
            </h2>
            {(since || placeLabel) && (
              <p className="text-sm text-donor-secondary">
                {[since && `Since ${since}`, placeLabel].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>

          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              age != null && ['Age', `${age}`],
              birthday && ['Birthday', birthday],
              b.grade && ['School', b.grade],
            ].filter(Boolean).map(([k, v]: any) => (
              <div key={k} className="rounded-xl border border-border bg-donor-inset p-3">
                <dt className="text-[11px] uppercase tracking-wider text-muted-foreground">{k}</dt>
                <dd className="mt-1 truncate font-semibold text-donor-heading">{v}</dd>
              </div>
            ))}
          </dl>

          {myEnrollments.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Programmes</p>
              <ul className="flex flex-wrap gap-2" aria-label="Programmes">
                {myEnrollments.map((e: any) => (
                  <li key={e.program.id} title={e.enrolled_date ? `Enrolled ${format(new Date(e.enrolled_date), 'd MMMM yyyy')}` : undefined}
                    className={cn('rounded-full border px-3 py-1 text-sm font-medium', programmeChipClass(e.program.id))}>
                    {e.program.name}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <Button className="min-h-[44px] rounded-xl" onClick={() => setAction(DONOR_REQUEST_KIND.UPDATE)}>
              Request an update
            </Button>
            {access?.children && (
              <Button variant="outline" className="min-h-[44px] gap-2 rounded-xl" onClick={downloadProfile} disabled={downloading}>
                <Download aria-hidden="true" className="h-4 w-4" /> {downloading ? 'Preparing…' : 'Download profile'}
              </Button>
            )}
            <Button variant="outline" className="min-h-[44px] rounded-xl" onClick={() => setAction(DONOR_REQUEST_KIND.VISIT_REPORT)}>
              Request a visit report
            </Button>
            {consented && name && (
              <Button variant="ghost" className="min-h-[44px] rounded-xl text-donor-link" onClick={() => setAction('letter')}>
                Write to {name}
              </Button>
            )}
          </div>

          {years != null && (
            <div className="rounded-2xl border border-donor-warm/40 bg-donor-inset p-4">
              <p className="flex items-center gap-2 text-xs font-semibold tracking-wider text-donor-warm">
                <Sparkles aria-hidden="true" className="h-4 w-4" /> MILESTONE
              </p>
              <p className="mt-2 text-donor-heading">
                {years < 1 ? 'Less than a year' : `${years} ${years === 1 ? 'year' : 'years'}`} of your sponsorship
                {gradeChange ? `, from ${gradeChange.from} to ${gradeChange.to}.` : '.'}
              </p>
            </div>
          )}

          {data.receipts?.some((r: any) => Number(r.amount_received) > 0) ? (
            <p className="text-sm text-donor-secondary">
              Your recorded contribution:{' '}
              <span className="font-semibold text-donor-heading">{transactionTotal(receivedRows([], data.receipts), currency)}</span>
            </p>
          ) : null}
        </div>
      </section>

      {!consented && (
        <Card className="rounded-2xl">
          <CardContent className="space-y-3 p-5">
            <h3 className="flex items-center gap-2 font-semibold text-donor-heading">
              <ShieldCheck aria-hidden="true" className="h-4 w-4 text-donor-link" /> Why there is no name or photo
            </h3>
            <p className="text-sm text-donor-secondary">
              The guardian has not yet signed a photo and name release. Under the Kenya Data Protection Act,
              a participant's name and picture are shown to sponsors only once that consent is recorded.
            </p>
            <p className="text-sm text-donor-secondary">You can still see:</p>
            <ul className="list-disc space-y-1 pl-5 text-sm text-foreground">
              <li>School progress</li>
              <li>What your giving funded</li>
              <li>Approved programme updates</li>
            </ul>
          </CardContent>
        </Card>
      )}

      {/* About + What you fund */}
      <section className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <Card className="rounded-2xl">
          <CardContent className="space-y-4 p-5">
            <FoldSection id={`about-${b.id}`} title={`About ${name || 'this participant'}`} icon={Sparkles} summary={`${aboutRows.length} details`} defaultOpen={aboutRows.length <= 4}>
            {aboutRows.length > 0 ? (
              <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                {aboutRows.map(([k, v]) => (
                  <div key={k} className="min-w-0 space-y-1">
                    <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{k}</dt>
                    <dd className="break-words text-sm text-foreground">{v}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="text-sm text-muted-foreground">
                A short profile with {subject === 'this participant' ? 'their' : `${subject}'s`} interests and hopes appears here after the next home or school visit, when staff record it.
              </p>
            )}
            </FoldSection>
            {quote && (
              <blockquote className="border-l-2 border-primary pl-4">
                <p className="text-sm italic text-foreground">“{quote.message}”</p>
                <footer className="mt-1 text-xs text-muted-foreground">
                  {format(new Date(quote.reviewed_at || quote.created_at), 'd MMM yyyy')}
                </footer>
              </blockquote>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-2xl">
          <CardContent className="space-y-4 p-5">
            <h3 className="font-display text-lg font-semibold text-donor-heading">What you fund</h3>
            {needsQ.isLoading ? (
              <Skeleton className="h-20" />
            ) : needsQ.error ? (
              <p role="alert" className="text-sm text-destructive">Could not load funded needs: {(needsQ.error as Error).message}</p>
            ) : needsQ.data?.length ? (
              <ul className="space-y-2">
                {needsQ.data.map((n) => {
                  const s = needStatusLabel(n.need_status);
                  return (
                    <li key={n.need_type_id} className="flex items-center justify-between gap-3 rounded-xl bg-donor-inset p-3 text-sm">
                      <span className="font-medium text-donor-heading">{n.need_name}</span>
                      <span className="flex items-center gap-2 text-donor-secondary">
                        <span aria-hidden="true" className={cn('h-2.5 w-2.5 rounded-full',
                          s.tone === 'met' && 'bg-primary', s.tone === 'partial' && 'bg-donor-warm',
                          s.tone === 'unmet' && 'bg-donor-gap', s.tone === 'unknown' && 'border border-muted-foreground')} />
                        {s.label}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No allocations from your giving have been recorded for this participant yet.</p>
            )}
            <p className="text-xs text-muted-foreground">Allocated from your giving, not estimated. Traced to recorded disbursements.</p>
          </CardContent>
        </Card>
      </section>

      {b.bio && b.bio.trim() && (
        <StorySection
          title={`${name ? `${name.split(' ')[0]}'s` : 'Their'} story`}
          text={b.bio}
          recordedBy={org?.name || null}
          updatedAt={b.bio_updated_at || null}
        />
      )}

      {/* Latest */}
      <section className="space-y-3">
        <h3 className="font-display text-lg font-semibold text-donor-heading">Latest from {placeLabel || 'the programme'}</h3>
        {updatesQ.isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-56 rounded-2xl" />)}</div>
        ) : updatesQ.error ? (
          <p role="alert" className="text-sm text-destructive">Could not load updates: {(updatesQ.error as Error).message}</p>
        ) : updatesQ.data?.length ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {updatesQ.data.map((u) => <UpdateCard key={u.id} item={u} />)}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Photos, letters and visit notes appear here once staff approve them for you. Most sponsors receive an update after each school term.</p>
        )}
      </section>

      {/* Progress */}
      <Card className="rounded-2xl">
        <CardContent className="space-y-3 p-5">
          <FoldSection id={`school-history-${b.id}`} title="School progress" icon={GraduationCap} summary={`${academics.length} records`}>
          {loading ? <Skeleton className="h-20" /> : academics.length ? (
            <ul className="space-y-2">
              {academics.slice(0, 5).map((a) => (
                <li key={a.id} className="flex items-center justify-between rounded-xl bg-donor-inset p-3 text-sm">
                  <span className="text-donor-heading">{a.academic_year} · {a.term}</span>
                  <span className="flex items-center gap-3">
                    {a.total_marks != null && <span className="font-semibold">{a.total_marks}{a.out_of ? `/${a.out_of}` : ''}</span>}
                    {a.overall_grade && <Badge variant="outline">{a.overall_grade}</Badge>}
                  </span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">Term results appear here once the school report for this term has been recorded.</p>}
          </FoldSection>
        </CardContent>
      </Card>

      {/* Shared documents */}
      <Card className="rounded-2xl">
        <CardContent className="space-y-3 p-5">
          <FoldSection id={`documents-${b.id}`} title="Documents shared with you" icon={FileText} summary={`${myDocs.length} files`}>
          {myDocs.length ? (
            <ul className="space-y-2">
              {myDocs.map((d: any) => (
                <li key={d.id} className="flex items-center justify-between gap-3 rounded-xl bg-donor-inset p-3 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-donor-heading">{d.document_name}</span>
                    <span className="text-xs text-muted-foreground">{d.document_type || 'document'} · {format(new Date(d.created_at), 'MMM d, yyyy')}</span>
                  </span>
                  <Button size="sm" variant="outline" className="min-h-[44px] rounded-xl" onClick={() => openDoc(d)}>View</Button>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">Report cards and letters appear here when staff share them with you.</p>}
          </FoldSection>
        </CardContent>
      </Card>

      <Dialog open={!!action} onOpenChange={(o) => { if (!o) setAction(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{actionTitle}</DialogTitle>
            <DialogDescription>
              {action === 'letter'
                ? 'Your letter is reviewed by staff before it is passed on.'
                : 'Staff review every request. Nothing is shared with you until it is approved.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="donor-action-message">{action === 'letter' ? 'Your letter' : 'What would you like to know?'}</Label>
            <Textarea id="donor-action-message" value={message} onChange={(e) => setMessage(e.target.value)} rows={5} />
          </div>
          <DialogFooter>
            <Button variant="ghost" className="min-h-[44px]" onClick={() => setAction(null)}>Cancel</Button>
            <Button className="min-h-[44px]" loading={submitting} disabled={!message.trim() || submitting} onClick={submitAction}>
              Send
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const IMAGE_EXT = /\.(png|jpe?g|webp|gif)(\?|$)/i;

function UpdateCard({ item }: { item: { kind: 'update' | 'upload'; category?: string | null; title: string; date: string; file?: string | null } }) {
  const isImage = !!item.file && IMAGE_EXT.test(item.file);
  const ref = item.kind === 'upload' && item.file && !/^https?:\/\//i.test(item.file)
    ? `beneficiary-documents:${item.file.replace(/^beneficiary-documents\//, '')}` : item.file;
  const { ref: el, src, markFailed } = useInViewSignedPhoto(isImage ? ref : null, isImage);
  return (
    <article className="overflow-hidden rounded-2xl border border-border bg-card">
      <div ref={el} className="aspect-[16/10] w-full bg-donor-inset">
        {src ? (
          <img src={src} alt="" onError={markFailed} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center">
            <ImageOff aria-hidden="true" className="h-8 w-8 text-muted-foreground" />
          </div>
        )}
      </div>
      <div className="space-y-1 p-4">
        {item.category && <p className="text-[11px] font-semibold uppercase tracking-wider text-donor-link">{String(item.category).replace(/_/g, ' ')}</p>}
        <h4 className="font-semibold text-donor-heading">{item.title}</h4>
        <p className="text-xs text-muted-foreground">{format(new Date(item.date), 'd MMM yyyy')}</p>
      </div>
    </article>
  );
}

/** Full-width story: reading width, first 4 lines then a fade with "Read full story". */
function StorySection({ title, text, recordedBy, updatedAt }: { title: string; text: string; recordedBy: string | null; updatedAt: string | null }) {
  const ref = useRef<HTMLParagraphElement | null>(null);
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || open) return;
    const check = () => setOverflows(el.scrollHeight > el.clientHeight + 1);
    check();
    const ro = new ResizeObserver(check); ro.observe(el);
    return () => ro.disconnect();
  }, [text, open]);
  const id = 'donor-story-body';
  return (
    <Card className="rounded-2xl">
      <CardContent className="space-y-3 p-5 sm:p-6">
        <h3 className="font-display text-lg font-semibold text-donor-heading">{title}</h3>
        <div className="relative max-w-[70ch]">
          <p id={id} ref={ref} className={cn('whitespace-pre-line text-base leading-[1.7] text-foreground', !open && 'line-clamp-4')}>{text}</p>
          {!open && overflows && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-card to-transparent" />}
        </div>
        {(overflows || open) && (
          <Button variant="link" className="h-auto px-0 text-donor-link" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
            {open ? 'Show less' : 'Read full story'}
          </Button>
        )}
        {recordedBy && updatedAt && (
          <p className="text-xs text-muted-foreground">Recorded by {recordedBy} · {format(new Date(updatedAt), 'MMMM yyyy')}</p>
        )}
      </CardContent>
    </Card>
  );
}
