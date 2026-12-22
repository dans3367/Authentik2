import { useQuery } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useAuth } from './useAuth';

export function useNewsletterReview(enabled = true) {
  const { user } = useAuth();
  return useQuery<{ enabled: boolean; isReviewer: boolean }>({
    queryKey: ['/api/newsletters/review-status', user?.tenantId, user?.id],
    queryFn: async () => (await apiRequest('GET', '/api/newsletters/review-status')).json(),
    enabled: enabled && !!user,
    staleTime: 0,
    refetchOnWindowFocus: true,
    retry: 1,
  });
}

export function refreshNewsletters() {
  for (const key of ['/api/newsletters', '/api/newsletters/page-data', '/api/newsletters/reviews', 'tracking']) {
    void queryClient.invalidateQueries({ queryKey: [key] });
  }
}
