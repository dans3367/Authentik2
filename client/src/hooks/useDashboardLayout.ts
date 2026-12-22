import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { User } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { useReduxAuth } from "./useReduxAuth";

export type DashboardLayout = NonNullable<User["dashboardLayout"]>;
type LayoutResponse = { layout: DashboardLayout | null };

const endpoint = "/api/users/dashboard-layout";

export function useDashboardLayout() {
  const queryClient = useQueryClient();
  const { user } = useReduxAuth();
  const queryKey = [endpoint, user?.id] as const;

  const query = useQuery<LayoutResponse>({
    queryKey,
    enabled: !!user,
    queryFn: async ({ signal }) => {
      const res = await apiRequest("GET", endpoint, undefined, { signal });
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
  });

  const mutation = useMutation({
    mutationFn: async (layout: DashboardLayout): Promise<LayoutResponse> => {
      const res = await apiRequest("PATCH", endpoint, layout);
      return res.json();
    },
    onMutate: async (patch) => {
      if (patch.showMascot === undefined) return;
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<LayoutResponse>(queryKey);
      queryClient.setQueryData<LayoutResponse>(queryKey, {
        layout: { ...previous?.layout, showMascot: patch.showMascot },
      });
      return previous;
    },
    onError: (_error, _patch, previous) => {
      if (previous) queryClient.setQueryData(queryKey, previous);
    },
    onSuccess: (data) => {
      queryClient.setQueryData(queryKey, data);
    },
  });

  return {
    layout: query.data?.layout ?? null,
    showMascot: !!query.data && query.data.layout?.showMascot !== false,
    isLoading: query.isLoading,
    isFetched: query.isFetched,
    loadFailed: query.isError,
    reload: query.refetch,
    saveLayout: mutation.mutate,
    isSaving: mutation.isPending,
    saveFailed: mutation.isError,
  };
}
