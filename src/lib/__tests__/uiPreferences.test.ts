import { beforeEach, describe, expect, it, vi, afterEach } from 'vitest';
import { readUiPreference, writeUiPreference } from '../uiPreferences';
beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());
describe('per-user reference preferences', () => {
  it('persists a closed section without changing another user preference', () => {
    writeUiPreference('apex-fold:alice:history', false);
    writeUiPreference('apex-fold:bob:history', true);
    expect(readUiPreference('apex-fold:alice:history', true)).toBe(false);
    expect(readUiPreference('apex-fold:bob:history')).toBe(true);
  });
  it('keeps a supplied default when browser storage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(() => writeUiPreference('history', true)).not.toThrow();
    expect(readUiPreference('history', true)).toBe(true);
  });
});
