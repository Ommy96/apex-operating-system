import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProtectedRoute } from '../ProtectedRoute';

const refreshOrganization = vi.fn().mockResolvedValue(undefined);
const auth: { user: any; loading: boolean; userRole: string; signOut: ReturnType<typeof vi.fn> } = { user: { id: 'user-1', user_metadata: {} }, loading: false, userRole: 'staff', signOut: vi.fn().mockResolvedValue(undefined) };
const organization: { currentOrganization: any; userOrganizations: any[]; isLoading: boolean; error: string | null; refreshOrganization: ReturnType<typeof vi.fn> } = { currentOrganization: null, userOrganizations: [], isLoading: false, error: null, refreshOrganization };

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));
vi.mock('@/hooks/useOrganization', () => ({ useOrganization: () => organization }));
vi.mock('@/hooks/usePermissions', () => ({ usePermissions: () => ({ hasPermission: () => true, isSuperAdmin: false, isLoading: false }) }));

function renderRoute() {
  return render(<MemoryRouter initialEntries={['/dashboard']}><Routes>
    <Route path="/dashboard" element={<ProtectedRoute><div>Workspace content</div></ProtectedRoute>} />
    <Route path="/register-organization" element={<div>Registration screen</div>} />
    <Route path="/auth/confirm" element={<div>Invitation completion</div>} />
  </Routes></MemoryRouter>);
}

describe('ProtectedRoute organisation resolution', () => {
  beforeEach(() => {
    auth.user = { id: 'user-1', user_metadata: {} };
    organization.currentOrganization = null;
    organization.userOrganizations = [];
    organization.isLoading = false;
    organization.error = null;
    refreshOrganization.mockClear();
  });

  it('waits with an app-shell skeleton rather than flashing registration', () => {
    organization.isLoading = true;
    renderRoute();
    expect(screen.getByLabelText('Loading your workspace')).toBeInTheDocument();
    expect(screen.queryByText('Registration screen')).not.toBeInTheDocument();
  });

  it('shows Retry and Sign out after an organisation failure, never registration', () => {
    organization.error = 'Network unavailable';
    renderRoute();
    expect(screen.getByText("We couldn't load your organisation")).toBeInTheDocument();
    expect(screen.queryByText('Registration screen')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(refreshOrganization).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
  });

  it('allows registration only after a resolved empty membership list', () => {
    renderRoute();
    expect(screen.getByText('Registration screen')).toBeInTheDocument();
  });

  it('renders the workspace for an existing organisation member', () => {
    organization.currentOrganization = { organization_id: 'org-1' };
    organization.userOrganizations = [{ organization_id: 'org-1' }];
    renderRoute();
    expect(screen.getByText('Workspace content')).toBeInTheDocument();
    expect(screen.queryByText('Registration screen')).not.toBeInTheDocument();
  });

  it('finishes a pending invitation instead of starting a new organisation', () => {
    auth.user = { id: 'user-1', user_metadata: { pending_invitation_token: 'invite-token' } };
    renderRoute();
    expect(screen.getByText('Invitation completion')).toBeInTheDocument();
    expect(screen.queryByText('Registration screen')).not.toBeInTheDocument();
  });
});
