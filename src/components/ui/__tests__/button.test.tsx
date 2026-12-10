import { fireEvent, render, screen, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button } from '../button';
afterEach(() => { cleanup(); vi.useRealTimers(); });
describe('action submission protection', () => {
  it('dispatches a rapid double click once', () => {
    vi.useFakeTimers(); const submit = vi.fn();
    render(<Button onClick={submit}>Record donation</Button>);
    fireEvent.click(screen.getByRole('button')); fireEvent.click(screen.getByRole('button'));
    expect(submit).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(301); fireEvent.click(screen.getByRole('button'));
    expect(submit).toHaveBeenCalledTimes(2);
  });
  it('does not dispatch while loading and permits retry afterward', () => {
    const submit = vi.fn(); const { rerender } = render(<Button loading onClick={submit}>Allocate</Button>);
    fireEvent.click(screen.getByRole('button')); expect(submit).not.toHaveBeenCalled();
    rerender(<Button loading={false} onClick={submit}>Allocate</Button>);
    fireEvent.click(screen.getByRole('button')); expect(submit).toHaveBeenCalledTimes(1);
  });
});
