import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { defaultThemeSchema, type DefaultTheme, type NewsletterTheme } from "@shared/newsletterV2";
import { apiRequest } from "@/lib/queryClient";

/** The theme this user's new newsletters start with, shared by every editor. */
export function useDefaultNewsletterTheme(userId?: string) {
  const queryClient = useQueryClient();
  const queryKey = ["/api/users/newsletter-theme", userId];

  const { data, isLoading } = useQuery<DefaultTheme>({
    queryKey,
    enabled: !!userId,
    queryFn: async ({ signal }) => {
      const response = await apiRequest("GET", "/api/users/newsletter-theme", undefined, { signal });
      return defaultThemeSchema.parse(await response.json());
    },
    // A new newsletter waits for this. Open it without a default rather than stall.
    retry: false,
  });

  const { mutateAsync } = useMutation<DefaultTheme, Error, NewsletterTheme | null>({
    mutationFn: async theme => {
      const response = await apiRequest("PATCH", "/api/users/newsletter-theme", { theme });
      return defaultThemeSchema.parse(await response.json());
    },
    onSuccess: saved => queryClient.setQueryData(queryKey, saved),
  });

  return { defaultTheme: data?.theme ?? undefined, isLoading, saveDefaultTheme: mutateAsync };
}
