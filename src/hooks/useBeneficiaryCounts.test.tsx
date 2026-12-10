import { describe, it, expect, vi } from 'vitest';
import { dashboardPages } from '@/hooks/useBeneficiaryCounts';
describe('dashboard paginated reads', () => {
  it('loads a second page rather than silently stopping at 1000', async () => {
    const range = vi.fn().mockResolvedValueOnce({ data: Array.from({length: 1000}, (_, id) => ({id})), error: null }).mockResolvedValueOnce({data: [{id: 1000}], error: null});
    const query = {order: vi.fn().mockReturnValue({range})};
    expect((await dashboardPages(query)).length).toBe(1001);
    expect(query.order).toHaveBeenCalledWith('id'); expect(range).toHaveBeenLastCalledWith(1000,1999);
  });
  it('rejects an unavailable page instead of returning partial or zero figures', async () => {
    const error = new Error('permission denied');
    const query = {order: () => ({range: async () => ({data: null, error})})};
    await expect(dashboardPages(query)).rejects.toThrow('permission denied');
  });
});
