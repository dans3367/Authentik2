import { useQuery } from '@tanstack/react-query';
import type { internal } from '../../../convex/_generated/api';
import type { FunctionArgs, FunctionReturnType } from 'convex/server';
import { apiRequest } from '@/lib/queryClient';
import { useAuth } from './useAuth';

type Reads = Pick<typeof internal.emailTracking,
  'getCampaignStats' | 'getTenantCampaignStats' | 'getTenantRecentEvents' |
  'getCampaignSends' | 'getCampaignEvents' | 'getEmailTrajectory' |
  'getStatusBreakdown' | 'getRecipientEngagement'>;

// Refresh through Express so each read uses the current session and role.
// Tenant IDs are for cache isolation only. The server supplies the actual ID.
export function useTrackingQuery<K extends keyof Reads>(
  operation: K, args: Omit<FunctionArgs<Reads[K]>, 'tenantId'> & { tenantId?: string } | 'skip',
  live = false,
): FunctionReturnType<Reads[K]> | undefined {
  const { user } = useAuth();
  const enabled = !!user && args !== 'skip' && (!args.tenantId || args.tenantId === user.tenantId);
  const query = useQuery<FunctionReturnType<Reads[K]>>({
    queryKey: ['tracking', user?.tenantId, user?.id, user?.role, operation, args],
    enabled,
    queryFn: async ({ signal }) => {
      if (args === 'skip') throw new Error('Missing tracking arguments');
      const { tenantId, ...params } = args;
      if (operation === 'getTenantCampaignStats' && 'campaignIds' in args && Array.isArray(args.campaignIds)) {
        const rows = [];
        for (let offset = 0; offset < args.campaignIds.length; offset += 100) {
          const response = await apiRequest('POST', '/api/newsletters/tracking',
            { operation, sendType: 'newsletter', campaignIds: args.campaignIds.slice(offset, offset + 100) }, { signal });
          rows.push(...await response.json());
        }
        return rows;
      }
      const contact = operation === 'getRecipientEngagement';
      const response = await apiRequest('POST', contact ? '/api/email-contacts/engagement' : '/api/newsletters/tracking',
        contact ? params : { operation, ...params }, { signal });
      return response.json();
    },
    staleTime: live ? 5000 : 60000,
    refetchInterval: state => live ? (state.state.error ? 60000 : 15000) : false,
    refetchOnWindowFocus: true,
    retry: false,
  });
  return enabled && !query.error ? query.data : undefined;
}
