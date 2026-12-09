import { render, screen, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AnimatedNumber } from '../AnimatedNumber';
vi.mock('framer-motion', () => ({ useReducedMotion: () => false }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
describe('donor headline counts', () => {
  it('starts counting once, then snaps to a refetched value without another animation', () => {
    const frames = vi.spyOn(window,'requestAnimationFrame').mockImplementation(() => 1);
    vi.spyOn(window,'cancelAnimationFrame').mockImplementation(() => undefined);
    const { rerender } = render(<AnimatedNumber value={550} />);
    expect(frames).toHaveBeenCalledTimes(1);
    rerender(<AnimatedNumber value={551} />);
    expect(screen.getByText('551')).toBeTruthy();
    expect(frames).toHaveBeenCalledTimes(1);
  });
});
