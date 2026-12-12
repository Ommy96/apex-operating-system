import { afterEach, describe, expect, it } from 'vitest';
import { hasUnsavedChanges, setUnsavedChanges } from '../unsavedChanges';

describe('unsaved-work protection', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    setUnsavedChanges('test-owner', false);
  });

  it('tracks an ordinary edited form without screen-specific integration', () => {
    document.body.innerHTML = '<form><input name="title" value="Original"></form>';
    const form = document.querySelector('form')!;
    const input = document.querySelector('input')!;
    input.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    input.value = 'Changed';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(hasUnsavedChanges()).toBe(true);
    form.dispatchEvent(new Event('submit', { bubbles: true }));
    expect(hasUnsavedChanges()).toBe(false);
  });

  it('retains explicit dirty state for non-native form controls', () => {
    setUnsavedChanges('test-owner', true);
    expect(hasUnsavedChanges()).toBe(true);
    setUnsavedChanges('test-owner', false);
    expect(hasUnsavedChanges()).toBe(false);
  });
});
