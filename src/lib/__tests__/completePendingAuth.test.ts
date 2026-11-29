import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@supabase/supabase-js';
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), updateUser: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: mocks.rpc, auth: { updateUser: mocks.updateUser } } }));
import { completePendingAuth } from '../completePendingAuth';

const makeUser = (metadata: Record<string, unknown>) => ({ id: 'test-owner', user_metadata: metadata }) as User;
beforeEach(() => { vi.clearAllMocks(); mocks.rpc.mockResolvedValue({ data: { id: 'new-org' }, error: null }); mocks.updateUser.mockResolvedValue({ error: null }); });

describe('confirmed account completion', () => {
  it('uses saved organisation details without a caller-selected owner', async () => {
    await completePendingAuth(makeUser({ pending_organization: { name: 'Umazi Foundation', slug: 'umazi-test', type: 'Foundation', country: 'Kenya' } }));
    expect(mocks.rpc).toHaveBeenCalledWith('register_organization', expect.objectContaining({ _org_name: 'Umazi Foundation', _org_slug: 'umazi-test', _country: 'Kenya' }));
    expect(mocks.rpc.mock.calls[0][1]).not.toHaveProperty('_admin_user_id');
    expect(mocks.updateUser).toHaveBeenCalledWith({ data: { pending_organization: null } });
  });
  it('keeps pending details on slug conflict and retries with only a new URL', async () => {
    const user = makeUser({ pending_organization: { name: 'Umazi Foundation', slug: 'taken', type: 'Foundation' } });
    mocks.rpc.mockResolvedValueOnce({ error: { message: 'slug_taken' } });
    await expect(completePendingAuth(user)).rejects.toMatchObject({ message: 'slug_taken' });
    expect(mocks.updateUser).not.toHaveBeenCalled();
    await completePendingAuth(user, null, 'umazi-new-url');
    expect(mocks.rpc.mock.calls[1][1]).toMatchObject({ _org_name: 'Umazi Foundation', _org_slug: 'umazi-new-url' });
  });
  it('accepts only the saved token, never an invitation or user ID', async () => {
    await completePendingAuth(makeUser({ pending_invitation_token: 'one-use-token' }));
    expect(mocks.rpc).toHaveBeenCalledWith('accept_invitation', { _token: 'one-use-token' });
    expect(mocks.updateUser).toHaveBeenCalledWith({ data: { pending_invitation_token: null } });
  });
  it('does not clear mismatched or expired invitations', async () => {
    mocks.rpc.mockResolvedValueOnce({ error: { message: 'this invitation was sent to a different email address' } });
    await expect(completePendingAuth(makeUser({ pending_invitation_token: 'wrong-account-token' }))).rejects.toMatchObject({ message: 'this invitation was sent to a different email address' });
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });
  it('does not register or accept anything when no pending operation exists', async () => {
    await completePendingAuth(makeUser({}));
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it('deduplicates simultaneous completion requests', async () => {
    const user = makeUser({ pending_invitation_token: 'concurrent-token' });
    await Promise.all([completePendingAuth(user), completePendingAuth(user)]);
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
});