import { useQuery } from "@tanstack/react-query";
import type { Company } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { useReduxAuth } from "./useReduxAuth";

export function useCompanyProfile(enabled = true) {
  const { user } = useReduxAuth();
  return useQuery({
    queryKey: ["/api/company", user?.tenantId ?? user?.id],
    enabled: enabled && !!user,
    queryFn: async ({ signal }): Promise<Company | null> => {
      try {
        const response = await apiRequest("GET", "/api/company", undefined, { signal });
        return response.json();
      } catch (error) {
        if (error instanceof Error && "status" in error && error.status === 404) return null;
        throw error;
      }
    },
  });
}

// The company profile and Email Design share the standard logo.
export function useCompanyLogo(enabled = true) {
  return useQuery<{ logoUrl?: string | null }>({
    queryKey: ["/api/master-email-design"],
    enabled,
  });
}

export function usePersonalPhoto(url?: string | null) {
  const { data, isLoading } = useCompanyLogo(!!url);
  // Some accounts previously used the company logo as their personal photo.
  if (!url || isLoading || url.includes("/newsletter-logos/")) return undefined;
  if (data?.logoUrl && url.split(/[?#]/)[0] === data.logoUrl.split(/[?#]/)[0]) return undefined;
  return url;
}
