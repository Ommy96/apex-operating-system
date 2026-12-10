/** Preference storage is best-effort and never blocks capture in private/offline browsers. */
export function readUiPreference(key: string, fallback = false): boolean {
  try { const value = localStorage.getItem(key); return value === null ? fallback : value === 'true'; } catch { return fallback; }
}
export function writeUiPreference(key: string, value: boolean) {
  try { localStorage.setItem(key, String(value)); } catch { /* Storage can be unavailable. */ }
}
