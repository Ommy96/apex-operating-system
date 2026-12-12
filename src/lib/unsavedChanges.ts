const dirtyOwners = new Set<string>();
const formBaselines = new WeakMap<HTMLFormElement, string>();

function formSnapshot(form: HTMLFormElement): string {
  return JSON.stringify(Array.from(new FormData(form).entries(), ([key, value]) => [key, typeof value === 'string' ? value : value.name]).sort());
}

// Native capture keeps automatic update reloads safe on every form, including
// screens that do not use the shared settings or beneficiary dirty registries.
if (typeof document !== 'undefined') {
  document.addEventListener('focusin', event => {
    const form = (event.target as HTMLElement | null)?.closest('form');
    if (form && !formBaselines.has(form)) formBaselines.set(form, formSnapshot(form));
  }, true);
  const checkForm = (event: Event) => {
    const form = (event.target as HTMLElement | null)?.closest('form');
    if (!form) return;
    const baseline = formBaselines.get(form);
    form.dataset.unsavedChanges = String(baseline === undefined || formSnapshot(form) !== baseline);
  };
  document.addEventListener('input', checkForm, true);
  document.addEventListener('change', checkForm, true);
  document.addEventListener('submit', event => {
    const form = event.target as HTMLFormElement;
    formBaselines.delete(form);
    form.dataset.unsavedChanges = 'false';
  }, true);
  document.addEventListener('reset', event => {
    const form = event.target as HTMLFormElement;
    requestAnimationFrame(() => {
      formBaselines.set(form, formSnapshot(form));
      form.dataset.unsavedChanges = 'false';
    });
  }, true);
}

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
