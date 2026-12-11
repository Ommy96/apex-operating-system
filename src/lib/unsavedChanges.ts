const dirtyOwners = new Set<string>();

/** Shared best-effort registry used to prevent automatic update reloads losing work. */
export function setUnsavedChanges(owner: string, dirty: boolean) {
  if (dirty) dirtyOwners.add(owner);
  else dirtyOwners.delete(owner);
}

export function hasUnsavedChanges(): boolean {
  if (dirtyOwners.size > 0) return true;
  if (typeof document === 'undefined') return false;
  return document.querySelector('[data-unsaved-changes="true"]') !== null;
}

export function confirmUpdateReload(): boolean {
  if (!hasUnsavedChanges()) return true;
  return window.confirm('You have unsaved changes. Reload anyway and discard them?');
}
