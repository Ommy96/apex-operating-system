import { beforeEach, describe, expect, it, vi } from 'vitest';
import { attemptChunkReload, isChunkLoadError } from '../lazyWithRetry';
import { setUnsavedChanges } from '../unsavedChanges';

const chunkError = new Error('Failed to fetch dynamically imported module: https://example.test/assets/Dashboard-abc.js');

describe('chunk error recovery', () => {
  beforeEach(() => {
    sessionStorage.clear();
    setUnsavedChanges('test-form', false);
  });
  it.each([
    'Failed to fetch dynamically imported module: https://example.test/assets/Dashboard-abc.js',
    'Importing a module script failed',
    'ChunkLoadError: Loading chunk 42 failed',
  ])('recognises a stale deployment error: %s', (message) => {
    expect(isChunkLoadError(new Error(message))).toBe(true);
  });
  it('does not reload for an ordinary application error', () => {
    const reload = vi.fn();
    expect(attemptChunkReload(new Error('Permission denied'), reload)).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });
  it('reloads a stale chunk once and blocks a repeat reload loop', () => {
    const reload = vi.fn();
    expect(attemptChunkReload(chunkError, reload)).toBe(true);
    expect(attemptChunkReload(chunkError, reload)).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });
  it('does not automatically reload over unsaved work', () => {
    setUnsavedChanges('test-form', true);
    const reload = vi.fn();
    expect(attemptChunkReload(chunkError, reload)).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });
});
