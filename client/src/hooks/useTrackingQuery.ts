import { useQuery } from '@tanstack/react-query';
import type { internal } from '../../../convex/_generated/api';
import type { FunctionArgs, FunctionReturnType } from 'convex/server';
import { apiRequest } from '@/lib/queryClient';
import { useAuth } from './useAuth';

type Reads = Pick<typeof internal.emailTracking,
  'getCampaignStats' | 'getTenantCampaignStats' | 'getTenantRecentEvents' |
  'getCampaignSends' | 'getCampaignEvents' | 'getEmailTrajectory' |
  'getStatusBreakdown' | 'getRecipientEngagement'> & Pick<typeof internal.newsletterListItems, 'listByTenant'>;

// Refresh through Express so each read uses the current session and role.
// Tenant IDs are for cache isolation only. The server supplies the actual ID.
export function useTrackingQuery<K extends keyof Reads>(
  operation: K, args: Omit<FunctionArgs<Reads[K]>, 'tenantId'> & { tenantId?: string } | 'skip',
): FunctionReturnType<Reads[K]> | undefined {
  const { user } = useAuth();
  const enabled = !!user && args !== 'skip' && (!args.tenantId || args.tenantId === user.tenantId);
  const query = useQuery<FunctionReturnType<Reads[K]>>({
    queryKey: ['tracking', user?.tenantId, user?.id, user?.role, operation, args],
    enabled,
    queryFn: async () => {
      if (args === 'skip') throw new Error('Missing tracking arguments');
      const { tenantId, ...params } = args;
      const contact = operation === 'getRecipientEngagement';
      const response = await apiRequest('POST', contact ? '/api/email-contacts/engagement' : '/api/newsletters/tracking',
        contact ? params : { operation, ...params });
      return response.json();
    },
    staleTime: 5000,
    refetchInterval: state => state.state.error ? false : 15000,
    refetchOnWindowFocus: true,
    retry: false,
  });
  return enabled && !query.error ? query.data : undefined;
}
