import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { ensureWritten } from '@/lib/settingsWrite';
import { toast } from 'sonner';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
const FIELDS = { donor_contact_name: 'Name', donor_contact_role: 'Role', donor_contact_email: 'Email', donor_contact_phone: 'Phone / WhatsApp' } as const;
type ContactValues = Record<keyof typeof FIELDS, string>;
export function DonorContactSettings({ orgId }: { orgId?: string }) {
  const qc = useQueryClient(); const { user } = useAuth();
  const [draft, setDraft] = useState<Partial<ContactValues>>({});
  const q = useQuery({ queryKey: ['donor-contact-settings', orgId], enabled: !!orgId, queryFn: async () => {
    const { data, error } = await (supabase as any).from('organizations').select('id, donor_contact_name, donor_contact_role, donor_contact_email, donor_contact_phone').eq('id', orgId).single();
    if (error) { toast.error(error.message); throw error; } return data as ContactValues;
  }});
  const save = useMutation({ mutationFn: async () => {
    const values = Object.fromEntries(Object.keys(FIELDS).map(k => [k, (draft[k as keyof ContactValues] ?? q.data?.[k as keyof ContactValues] ?? '').trim() || null]));
    if (values.donor_contact_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(values.donor_contact_email))) throw new Error('Enter a valid contact email');
    const result = await (supabase as any).from('organizations').update({ ...values, updated_by: user?.id }).eq('id', orgId).select('id');
    ensureWritten(result, 'donor contact');
  }, onSuccess: () => { setDraft({}); qc.invalidateQueries({ queryKey: ['donor-contact-settings', orgId] }); qc.invalidateQueries({ queryKey: ['donor-portal', 'contact'] }); toast.success('Donor contact saved'); }, onError: (e: Error) => toast.error(e.message) });
  return <Card><CardHeader><CardTitle className="text-base">Donor contact</CardTitle></CardHeader><CardContent className="space-y-4">
    {q.isLoading ? <Skeleton className="h-32" /> : q.error ? <p role="alert" className="text-sm text-destructive">Could not load donor contact.</p> : <div className="grid gap-4 sm:grid-cols-2">{Object.entries(FIELDS).map(([key,label]) => <div key={key} className="space-y-2"><Label htmlFor={key}>{label}</Label><Input id={key} type={key.includes('email') ? 'email' : 'text'} value={draft[key as keyof ContactValues] ?? q.data?.[key as keyof ContactValues] ?? ''} onChange={e => setDraft(d => ({ ...d, [key]: e.target.value }))} /></div>)}</div>}
    <Button disabled={!q.data || !Object.keys(draft).length || save.isPending} onClick={() => save.mutate()}>Save contact</Button>
  </CardContent></Card>;
}
