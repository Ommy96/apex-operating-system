import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { confirmUpdateReload } from '@/lib/unsavedChanges';

const POLL_INTERVAL_MS = 5 * 60 * 1000;

export function VersionUpdateBanner() {
  const currentVersion = useRef<string | null>(null);
  const [updateAvailable, setUpdateAvailable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      try {
        const response = await fetch('/version.json', { cache: 'no-store' });
        if (!response.ok) return;
        const body = await response.json() as { version?: string };
        if (!body.version || cancelled) return;
        if (currentVersion.current === null) currentVersion.current = body.version;
        else if (currentVersion.current !== body.version) setUpdateAvailable(true);
      } catch {
        // Version checks are best-effort; normal navigation remains available.
      }
    };
    void check();
    const timer = window.setInterval(() => void check(), POLL_INTERVAL_MS);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void check();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  if (!updateAvailable) return null;
  return (
    <div role="status" className="fixed inset-x-3 bottom-4 z-toast mx-auto flex max-w-lg items-center justify-between gap-3 rounded-lg border bg-popover p-3 text-sm text-popover-foreground shadow-lg">
      <span>A new version of ApexOS is available.</span>
      <Button size="sm" onClick={() => { if (confirmUpdateReload()) window.location.reload(); }}>
        <RefreshCw className="h-4 w-4" />Reload
      </Button>
    </div>
  );
}
