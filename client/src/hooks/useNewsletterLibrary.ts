import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useReduxAuth } from "@/hooks/useReduxAuth";
import type { LibraryItem } from "@/utils/newsletter-report";

// The library's search, report and board span all pages. Keep each SQL read bounded.
export async function libraryPages(
  url: string,
  field: "newsletters" | "archivedNewsletters",
  signal?: AbortSignal,
) {
  const response = await apiRequest("GET", url, undefined, { signal });
  const data = await response.json();
  let more = data.hasMore;
  while (more && data[field]?.length) {
    const next = await apiRequest("GET", url + "&offset=" + data[field].length, undefined, { signal });
    const page = await next.json();
    if (!page[field]?.length) break;
    data[field].push(...page[field]);
    more = page.hasMore;
  }
  return data;
}

export function libraryRefresh(items?: Pick<LibraryItem, "status" | "scheduledAt">[]) {
  if (items?.some((item) => item.status === "sending" || item.status === "pending_review")) return 15000;
  if (items?.some((item) => item.status === "scheduled")) return 60000;
  return false;
}

export function useDashboardNewsletters(shopId?: string | null) {
  const { user } = useReduxAuth();
  return useQuery<{ newsletters: LibraryItem[] }>({
    queryKey: ["/api/newsletters", "dashboard", user?.tenantId, user?.id, user?.role, shopId ?? null],
    queryFn: ({ signal }) =>
      libraryPages("/api/newsletters?emailType=newsletter&view=dashboard", "newsletters", signal),
    enabled: !!user,
    staleTime: 30000,
    refetchInterval: (query) => libraryRefresh(query.state.data?.newsletters),
    refetchOnWindowFocus: true,
    retry: 1,
  });
}
