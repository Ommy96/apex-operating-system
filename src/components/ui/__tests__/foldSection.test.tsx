import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FoldSection } from '@/components/FoldSection';
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'non-admin' } }) }));
afterEach(() => { cleanup(); localStorage.clear(); window.history.replaceState({}, '', '/'); });
describe('reference visibility overrides', () => {
  it('opens when a hidden field receives a validation error', async () => {
    const { rerender } = render(<FoldSection id="optional" title="More details"><input aria-label="Detail" aria-invalid={false} /></FoldSection>);
    expect(screen.getByRole('button', { name: 'More details' })).toHaveAttribute('aria-expanded', 'false');
    rerender(<FoldSection id="optional" title="More details"><input aria-label="Detail" aria-invalid /></FoldSection>);
    await waitFor(() => expect(screen.getByRole('button', { name: 'More details' })).toHaveAttribute('aria-expanded', 'true'));
  });
  it('opens for unread content despite a saved closed preference', async () => {
    localStorage.setItem('apex-fold:non-admin:history', 'false');
    render(<FoldSection id="history" title="History" unread>New event</FoldSection>);
    await waitFor(() => expect(screen.getByRole('button', { name: 'History' })).toHaveAttribute('aria-expanded', 'true'));
  });
  it('opens a matching deep link', async () => {
    window.history.replaceState({}, '', '/?tab=attachments');
    render(<FoldSection id="attachments" title="Attachments">File</FoldSection>);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Attachments' })).toHaveAttribute('aria-expanded', 'true'));
  });
});
