import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { DONOR_ROLES, DONOR_MEMBER_STATUS, lastOwnerBlocked, sameValue } from '@/lib/donorTeam';

const sb = supabase as any;
export function DonorTeamPanel({ donorAccountId }: { donorAccountId: string }) {
  const qc = useQueryClient();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<string>('viewer');
  const key = ['donor-team', donorAccountId];
  const team = useQuery({
    queryKey: key, enabled: !!donorAccountId,
    queryFn: async () => {
      const { data, error } = await sb.rpc('get_donor_team', { _account: donorAccountId });
      if (error) { toast.error(error.message); throw error; }
      return data as { members: any[]; invitations: any[]; audit: any[] };
    },
  });
  const invite = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke('donor-team-invite', { body: { donor_account_id: donorAccountId, email, role } });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      return data as any;
    },
    onMutate: () => toast.message('Sending invitation…'),
    onSuccess: (d) => { d.ok ? toast.success('Invitation emailed') : toast.warning(`Invitation saved; email ${d.status}`); setEmail(''); qc.invalidateQueries({ queryKey: key }); },
    onError: (e: any) => toast.error(e.message),
  });
  const change = useMutation({
    mutationFn: async (v: { member: string; role: string; remove: boolean }) => {
      const { error } = await sb.rpc('change_donor_member', { _account: donorAccountId, _member: v.member, _role: v.role, _remove: v.remove });
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Team updated'); qc.invalidateQueries({ queryKey: key }); },
    onError: (e: any) => toast.error(e.message),
  });
  if (team.isLoading) return <Skeleton className="h-48" />;
  if (team.error) return <p role="alert" className="text-destructive">Could not load the team.</p>;
  const members = team.data?.members || [];
  return <div className="space-y-6">
    <form className="flex flex-wrap items-end gap-3" onSubmit={e => { e.preventDefault(); invite.mutate(); }}>
      <div><Label htmlFor="donor-invite-email">Colleague email</Label><Input id="donor-invite-email" type="email" required value={email} onChange={e => setEmail(e.target.value)} /></div>
      <div><Label>Role</Label><Select value={role} onValueChange={setRole}><SelectTrigger className="w-40" aria-label="Invitation role"><SelectValue /></SelectTrigger><SelectContent>{DONOR_ROLES.map(r => <SelectItem key={r} value={r} className="capitalize">{r}</SelectItem>)}</SelectContent></Select></div>
      <Button type="submit" disabled={invite.isPending || !email}>Invite</Button>
    </form>
    <section><h3 className="font-semibold mb-2">Members</h3>{members.map(m => <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 border-b py-2">
      <span className="text-sm font-mono">{m.user_id}</span>
      <div className="flex items-center gap-2"><Badge variant={sameValue(m.status, DONOR_MEMBER_STATUS.ACTIVE) ? 'secondary' : 'outline'}>{m.status}</Badge>
        {sameValue(m.status, DONOR_MEMBER_STATUS.ACTIVE) && <>
          <Select value={m.role} onValueChange={r => lastOwnerBlocked(members, m.id, r, false) ? toast.error('The last owner cannot be demoted') : change.mutate({ member: m.id, role: r, remove: false })}><SelectTrigger className="w-32 h-8" aria-label="Member role"><SelectValue /></SelectTrigger><SelectContent>{DONOR_ROLES.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent></Select>
          <Button size="sm" variant="outline" disabled={lastOwnerBlocked(members, m.id, m.role, true)} onClick={() => change.mutate({ member: m.id, role: m.role, remove: true })}>Remove</Button>
        </>}</div></div>)}</section>
    <section><h3 className="font-semibold mb-2">Invitations</h3>{(team.data?.invitations || []).map(i => <p key={i.id} className="text-sm border-b py-1">{i.email} · {i.role} · {i.status} · expires {new Date(i.expires_at).toLocaleDateString()}</p>)}</section>
    <section><h3 className="font-semibold mb-2">Activity</h3>{(team.data?.audit || []).map((a, n) => <p key={n} className="text-xs border-b py-1"><time>{new Date(a.occurred_at).toLocaleString()}</time> · <span className="font-mono">{a.actor}</span> · {a.action}{a.object_id ? ` · ${a.object_id}` : ''}</p>)}</section>
  </div>;
}
