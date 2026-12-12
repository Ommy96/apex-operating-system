import { logger } from "@/lib/logger";
import { useState, useEffect, useCallback, createContext, useContext, ReactNode, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { toast } from 'sonner';

interface Organization {
  organization_id: string;
  organization_name: string;
  organization_slug: string;
  user_role: string;
}

interface OrganizationContextType {
  currentOrganization: Organization | null;
  userOrganizations: Organization[];
  isLoading: boolean;
  error: string | null;
  switchOrganization: (orgId: string) => Promise<boolean>;
  refreshOrganization: () => Promise<void>;
}

const OrganizationContext = createContext<OrganizationContextType | undefined>(undefined);

export const OrganizationProvider = ({ children }: { children: ReactNode }) => {
  const { user, loading: authLoading } = useAuth();
  const [currentOrganization, setCurrentOrganization] = useState<Organization | null>(null);
  const [userOrganizations, setUserOrganizations] = useState<Organization[]>([]);
  const [resolvedForUserId, setResolvedForUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const requestSequence = useRef(0);

  const fetchUserOrganizations = useCallback(async (userId: string): Promise<Organization[]> => {
    const { data, error: fetchError } = await supabase
      .from('organization_members')
      .select(`
        organization_id,
        role,
        organizations!inner (
          id,
          name,
          slug
        )
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: true });

    if (fetchError) throw fetchError;
    return (data ?? []).map((item: any) => ({
      organization_id: item.organization_id,
      organization_name: item.organizations.name,
      organization_slug: item.organizations.slug,
      user_role: item.role,
    }));
  }, []);

  const fetchCurrentOrganization = useCallback(async (): Promise<Organization | null> => {
    const { data, error: fetchError } = await supabase
      .rpc('get_user_current_organization', { _user_id: user?.id ?? null });
    if (fetchError) throw fetchError;
    return data?.[0] ?? null;
  }, [user?.id]);

  const refreshOrganization = useCallback(async () => {
    const userId = user?.id;
    const request = ++requestSequence.current;
    if (!userId) {
      setCurrentOrganization(null);
      setUserOrganizations([]);
      setResolvedForUserId(null);
      setError(null);
      return;
    }

    // This also makes a manual Retry a loading state, preventing a premature redirect.
    setResolvedForUserId(null);
    setError(null);
    try {
      // Convert failures to values so Promise.all waits for BOTH reads before resolving.
      const [currentResult, membershipsResult] = await Promise.all([
        fetchCurrentOrganization().then(value => ({ value }), error => ({ error })),
        fetchUserOrganizations(userId).then(value => ({ value }), error => ({ error })),
      ]);
      if (request !== requestSequence.current) return;
      if ('error' in currentResult) throw currentResult.error;
      if ('error' in membershipsResult) throw membershipsResult.error;

      const memberships = membershipsResult.value;
      let current = currentResult.value;
      if (!current && memberships.length > 0) {
        const { data, error: switchError } = await supabase.rpc('switch_user_organization', {
          _user_id: userId,
          _org_id: memberships[0].organization_id,
        });
        if (switchError) throw switchError;
        if (!data) throw new Error('Your organisation membership could not be selected. Please retry.');
        current = memberships[0];
      }
      if (request !== requestSequence.current) return;
      setUserOrganizations(memberships);
      setCurrentOrganization(current);
      setResolvedForUserId(userId);
    } catch (err) {
      if (request !== requestSequence.current) return;
      const message = (err as { message?: string })?.message || 'Failed to fetch organisation';
      logger.error('Error loading organisation:', err);
      setCurrentOrganization(null);
      setUserOrganizations([]);
      setError(message);
      setResolvedForUserId(userId);
      toast.error(`We couldn't load your organisation: ${message}`);
    }
  }, [user?.id, fetchCurrentOrganization, fetchUserOrganizations]);

  const switchOrganization = useCallback(async (orgId: string): Promise<boolean> => {
    if (!user?.id) {
      toast.error('You must be logged in to switch organizations');
      return false;
    }
    try {
      const { data, error: switchError } = await supabase.rpc('switch_user_organization', {
        _user_id: user.id,
        _org_id: orgId,
      });
      if (switchError) throw switchError;
      if (!data) {
        toast.error('You do not have access to this organization');
        return false;
      }
      await refreshOrganization();
      toast.success('Organization switched successfully');
      return true;
    } catch (err) {
      logger.error('Error switching organization:', err);
      toast.error(`Failed to switch organization: ${(err as { message?: string })?.message ?? 'unknown error'}`);
      return false;
    }
  }, [user?.id, refreshOrganization]);

  useEffect(() => {
    if (authLoading) return;
    void refreshOrganization();
  }, [authLoading, user?.id, refreshOrganization]);

  const isLoading = authLoading || (!!user && resolvedForUserId !== user.id);

  return (
    <OrganizationContext.Provider
      value={{
        currentOrganization,
        userOrganizations,
        isLoading,
        error,
        switchOrganization,
        refreshOrganization,
      }}
    >
      {children}
    </OrganizationContext.Provider>
  );
};

export const useOrganization = (): OrganizationContextType => {
  const context = useContext(OrganizationContext);
  if (context === undefined) {
    throw new Error('useOrganization must be used within an OrganizationProvider');
  }
  return context;
};
