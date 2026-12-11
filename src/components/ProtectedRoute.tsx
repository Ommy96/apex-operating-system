import { ReactNode } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useOrganization } from '@/hooks/useOrganization';
import { usePermissions } from '@/hooks/usePermissions';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { shouldRedirectToRegistration } from '@/lib/organizationRouting';

interface ProtectedRouteProps {
  children: ReactNode;
  requireRole?: 'admin' | 'management' | 'staff';
  requirePermission?: { module: string; action: string; resource: string };
}

function AppShellSkeleton() {
  return (
    <div className="flex min-h-screen bg-background" aria-label="Loading your workspace" aria-busy="true">
      <aside className="hidden w-64 shrink-0 border-r p-5 md:block">
        <Skeleton className="mb-8 h-8 w-36" />
        <div className="space-y-4">{Array.from({ length: 8 }, (_, index) => <Skeleton key={index} className="h-8 w-full" />)}</div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="flex h-14 items-center justify-between border-b px-4 md:px-6"><Skeleton className="h-7 w-44" /><Skeleton className="h-8 w-8 rounded-full" /></header>
        <main className="space-y-6 p-4 md:p-6"><Skeleton className="h-8 w-64" /><Skeleton className="h-4 w-80 max-w-full" /><div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-32" />)}</div><Skeleton className="h-64 w-full" /></main>
      </div>
    </div>
  );
}

export function ProtectedRoute({ children, requireRole, requirePermission }: ProtectedRouteProps) {
  const { user, loading, userRole, signOut } = useAuth();
  const { currentOrganization, userOrganizations, isLoading: orgLoading, error: orgError, refreshOrganization } = useOrganization();
  const { hasPermission, isSuperAdmin: superAdmin, isLoading: permLoading } = usePermissions();
  const navigate = useNavigate();

  if (loading || orgLoading) return <AppShellSkeleton />;
  if (!user) return <Navigate to="/auth" replace />;

  if (orgError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="w-full max-w-md text-center">
          <AlertCircle className="mx-auto mb-4 h-10 w-10 text-warning" />
          <h1 className="text-xl font-semibold">We couldn't load your organisation</h1>
          <p className="mt-2 text-sm text-muted-foreground">Check your connection and try again.</p>
          <div className="mt-6 flex justify-center gap-3">
            <Button onClick={() => void refreshOrganization()}>Retry</Button>
            <Button variant="outline" onClick={() => { void signOut().then(() => navigate('/auth', { replace: true })); }}>Sign out</Button>
          </div>
        </div>
      </main>
    );
  }

  if (superAdmin && !currentOrganization && window.location.pathname !== '/admin/infera') {
    return <Navigate to="/admin/infera" replace />;
  }

  const pendingInvitation = user.user_metadata.pending_invitation_token;
  if (shouldRedirectToRegistration({
    hasUser: true,
    orgResolved: !orgLoading,
    error: orgError,
    membershipCount: userOrganizations.length,
    isSuperAdmin: superAdmin,
    hasPendingInvitation: !!pendingInvitation,
  })) return <Navigate to="/register-organization" replace />;

  if (!superAdmin && !currentOrganization && pendingInvitation) {
    return <Navigate to={`/auth/confirm?invite=${encodeURIComponent(pendingInvitation)}`} replace />;
  }

  if (superAdmin) return <>{children}</>;

  if (requirePermission && currentOrganization) {
    if (permLoading) return <AppShellSkeleton />;
    const { module, action, resource } = requirePermission;
    if (!hasPermission(module, action, resource)) {
      return (
        <div className="flex min-h-screen items-center justify-center"><div className="text-center"><h1 className="mb-2 text-2xl font-bold text-destructive">Access Denied</h1><p className="text-muted-foreground">You don't have permission to access this page.</p></div></div>
      );
    }
  }

  if (requireRole === 'admin' && userRole !== 'admin') {
    return (
      <div className="flex min-h-screen items-center justify-center"><div className="text-center"><h1 className="mb-2 text-2xl font-bold text-destructive">Access Denied</h1><p className="text-muted-foreground">You don't have permission to access this page.</p></div></div>
    );
  }

  if (requireRole === 'management' && !['admin', 'management'].includes(userRole || '')) {
    return (
      <div className="flex min-h-screen items-center justify-center"><div className="text-center"><h1 className="mb-2 text-2xl font-bold text-destructive">Access Denied</h1><p className="text-muted-foreground">You don't have permission to access this page.</p></div></div>
    );
  }

  return <>{children}</>;
}
