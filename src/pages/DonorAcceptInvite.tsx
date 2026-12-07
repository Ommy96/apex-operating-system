import { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { toast } from 'sonner';

export default function DonorAcceptInvite() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  if (!loading && !user) return <Navigate to={`/donor/login?redirect=${encodeURIComponent(`/donor/accept?token=${token}`)}`} replace />;
  const accept = async () => {
    setBusy(true);
    const { error } = await (supabase as any).rpc('accept_donor_invitation', { _token: token });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success('You have joined the donor portal');
    navigate('/donor/dashboard');
  };
  return <div className="min-h-screen grid place-items-center p-4"><Card className="max-w-md w-full"><CardContent className="p-6 space-y-4">
    <h1 className="text-xl font-bold">Accept donor portal invitation</h1>
    <p className="text-sm text-muted-foreground">Signed in as {user?.email}. This must match the invited email address.</p>
    <Button className="w-full" disabled={busy || !token} onClick={accept}>Accept invitation</Button>
  </CardContent></Card></div>;
}
