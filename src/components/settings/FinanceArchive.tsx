import { useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useOrganization } from '@/hooks/useOrganization';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

interface Archive { archive_id: string; zip_base64: string; files: { name: string; row_count: number; scope_note: string }[] }
export function FinanceArchive({ ownerUserId }: { ownerUserId?: string | null }) {
  const { currentOrganization } = useOrganization();
  const { user } = useAuth();
  const [archive, setArchive] = useState<Archive | null>(null);
  const [pending, setPending] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const orgId = currentOrganization?.organization_id;
  // Display only: the server re-checks membership and recorded ownership on every request.
  const isOwner = !!user?.id && ownerUserId === user.id;
  if (!isOwner || !orgId) return null;
  const prepare = async () => {
    setPending(true);
    try {
      const { data, error } = await supabase.functions.invoke('finance-archive', { body: { action: 'prepare', organization_id: orgId } });
      if (error || data?.error) throw new Error(data?.error || error?.message);
      setArchive(data as Archive); setDownloaded(false);
    } catch (error) { toast({ title: 'Archive unavailable', description: error instanceof Error ? error.message : 'Please try again.', variant: 'destructive' }); }
    finally { setPending(false); }
  };
  const download = async () => {
    if (!archive) return;
    setPending(true);
    try {
      const bytes = Uint8Array.from(atob(archive.zip_base64), char => char.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/zip' }));
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = `finance-archive-${orgId}.zip`;
      document.body.appendChild(anchor); anchor.click(); anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      const { data, error } = await supabase.functions.invoke('finance-archive', { body: { action: 'record_download', organization_id: orgId, archive_id: archive.archive_id } });
      if (error || data?.error) throw new Error(data?.error || error?.message);
      setDownloaded(true);
      toast({ title: 'Download started', description: 'Keep the ZIP and check its contents before requesting Stage 2.' });
    } catch (error) { toast({ title: 'Download could not be confirmed', description: error instanceof Error ? error.message : 'Please try again.', variant: 'destructive' }); }
    finally { setPending(false); }
  };
  return <Card><CardHeader><CardTitle>Finance archive</CardTitle><CardDescription>Owner-only historical backup for this organisation. No records are deleted. Preparation and download initiation are logged separately.</CardDescription></CardHeader><CardContent className="space-y-4">
    <Button onClick={archive ? download : prepare} loading={pending}><Download className="h-4 w-4" />{archive ? 'Download finance archive' : 'Prepare finance archive'}</Button>
    {archive && <><p className="text-sm text-muted-foreground">{downloaded ? 'Download started. Confirm the ZIP was saved on your device.' : 'Archive ready. Review the file counts, then download.'}</p><div className="max-h-72 overflow-auto"><table className="w-full text-sm"><thead><tr><th className="text-left">File</th><th className="text-right">Rows</th></tr></thead><tbody>{archive.files.map(file => <tr key={file.name}><td className="py-1" title={file.scope_note}>{file.name}</td><td className="text-right tabular-nums">{file.row_count}</td></tr>)}</tbody></table></div><Button variant="outline" onClick={prepare} disabled={pending}>Prepare a fresh archive</Button></>}
  </CardContent></Card>;
}