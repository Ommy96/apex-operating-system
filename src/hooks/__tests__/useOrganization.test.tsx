import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OrganizationProvider, useOrganization } from '../useOrganization';
import { supabase } from '@/integrations/supabase/client';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'user-1' }, loading: false }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: vi.fn(), rpc: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

const membership = { organization_id: 'org-1', role: 'owner', organizations: { id: 'org-1', name: 'Heart to Heart', slug: 'h2ho' } };
const mockSupabase = supabase as any;

describe('organisation resolution', () => {
  beforeEach(() => vi.clearAllMocks());

  it('selects the first membership when no primary organisation is returned', async () => {
    const order = vi.fn().mockResolvedValue({ data: [membership], error: null });
    const eq = vi.fn().mockReturnValue({ order });
    const select = vi.fn().mockReturnValue({ eq });
    mockSupabase.from.mockReturnValue({ select } as never);
    mockSupabase.rpc.mockImplementation(async (name: string) => {
      if (name === 'get_user_current_organization') return { data: [], error: null } as never;
      if (name === 'switch_user_organization') return { data: true, error: null } as never;
      throw new Error(`Unexpected RPC ${name}`);
    });
    const wrapper = ({ children }: { children: ReactNode }) => <OrganizationProvider>{children}</OrganizationProvider>;
    const { result } = renderHook(() => useOrganization(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.currentOrganization?.organization_id).toBe('org-1');
    expect(result.current.userOrganizations).toHaveLength(1);
    expect(supabase.rpc).toHaveBeenCalledWith('switch_user_organization', { _user_id: 'user-1', _org_id: 'org-1' });
    expect(result.current.error).toBeNull();
  });

  it('exposes an error after both reads finish instead of treating it as no membership', async () => {
    const order = vi.fn().mockResolvedValue({ data: [membership], error: null });
    const eq = vi.fn().mockReturnValue({ order });
    const select = vi.fn().mockReturnValue({ eq });
    mockSupabase.from.mockReturnValue({ select } as never);
    mockSupabase.rpc.mockResolvedValue({ data: null, error: { message: 'RPC blocked' } } as never);
    const wrapper = ({ children }: { children: ReactNode }) => <OrganizationProvider>{children}</OrganizationProvider>;
    const { result } = renderHook(() => useOrganization(), { wrapper });
    await waitFor(() => expect(result.current.error).toBe('RPC blocked'));
    expect(result.current.isLoading).toBe(false);
    expect(result.current.currentOrganization).toBeNull();
    expect(result.current.userOrganizations).toEqual([]);
  });
});
