import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isChunkLoadError } from '../lazyWithRetry';

vi.mock('@/lib/unsavedChanges', () => ({ hasUnsavedChanges: () => false }));

describe('chunk error recognition', () => {
  beforeEach(() => sessionStorage.clear());
  it.each([
    'Failed to fetch dynamically imported module: https://example.test/assets/Dashboard-abc.js',
    'Importing a module script failed',
    'ChunkLoadError: Loading chunk 42 failed',
  ])('recognises a stale deployment error: %s', (message) => {
    expect(isChunkLoadError(new Error(message))).toBe(true);
  });
  it('does not reload for an ordinary application error', () => {
    expect(isChunkLoadError(new Error('Permission denied'))).toBe(false);
  });
});
