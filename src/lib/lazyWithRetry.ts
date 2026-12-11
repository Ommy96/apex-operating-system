import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import { hasUnsavedChanges } from '@/lib/unsavedChanges';

export const CHUNK_ERROR_RE = /Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed|ChunkLoadError/i;

export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? `${error.name} ${error.message}` : String(error ?? '');
  return CHUNK_ERROR_RE.test(message);
}

function reloadKey(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? '');
  const asset = message.match(/[\w-]+\.js/)?.[0] ?? 'route';
  return `apexos-chunk-reload:${asset}`;
}

/**
 * Recover once from a deleted deployment chunk. Repeated failures are surfaced
 * to the error boundary instead of creating a reload loop.
 */
export function lazyWithRetry<T extends ComponentType<unknown>>(
  importer: () => Promise<{ default: T }>,
): LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      return await importer();
    } catch (error) {
      if (!isChunkLoadError(error) || hasUnsavedChanges()) throw error;
      const key = reloadKey(error);
      try {
        if (sessionStorage.getItem(key)) throw error;
        sessionStorage.setItem(key, '1');
      } catch (storageError) {
        if (storageError === error) throw error;
        // Storage may be unavailable; the boundary offers a manual reload.
        throw error;
      }
      window.location.reload();
      // Keep the old screen suspended while the browser performs the reload.
      return new Promise<{ default: T }>(() => undefined);
    }
  });
}
