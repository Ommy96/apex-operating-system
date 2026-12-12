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
export function attemptChunkReload(
  error: unknown,
  reload: () => void = () => window.location.reload(),
  storage: Storage = sessionStorage,
): boolean {
  if (!isChunkLoadError(error) || hasUnsavedChanges()) return false;
  try {
    const key = reloadKey(error);
    if (storage.getItem(key)) return false;
    storage.setItem(key, '1');
    reload();
    return true;
  } catch {
    return false;
  }
}

export function lazyWithRetry<T extends ComponentType<unknown>>(
  importer: () => Promise<{ default: T }>,
): LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      return await importer();
    } catch (error) {
      if (attemptChunkReload(error)) {
        // Keep the old screen suspended while the browser performs the reload.
        return new Promise<{ default: T }>(() => undefined);
      }
      throw error;
    }
  });
}
