import { useQuery } from "@tanstack/react-query";
import type { Promotion } from "@/components/promotions/PromotionCard";
import { apiRequest } from "@/lib/queryClient";

export function useOfferLibrary(enabled = true) {
  return useQuery<{ promotions: Promotion[]; tenantSlug?: string | null }>({
    queryKey: ["/api/promotions", "library"],
    queryFn: async ({ signal }) => (await apiRequest("GET", "/api/promotions?limit=1000", undefined, { signal })).json(),
    enabled,
    staleTime: 0,
  });
}
