import { useAuth } from "@/hooks/useAuth";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

interface PermissionsData {
  permissions: Record<string, boolean>;
}

export function usePermissions() {
  const { user, isLoading: authLoading } = useAuth();
  const { data, isLoading, error } = useQuery<PermissionsData>({
    queryKey: ["/api/me/permissions", user?.tenantId, user?.id, user?.role],
    enabled: !!user,
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/me/permissions");
      return response.json();
    },
    staleTime: 0,
    refetchOnWindowFocus: true,
    retry: 1,
  });

  const permissions = !user || authLoading || isLoading || error ? {} : data?.permissions ?? {};

  const hasPermission = (permission: string): boolean => {
    return permissions[permission] === true;
  };

  return {
    permissions,
    hasPermission,
    isLoading: authLoading || isLoading,
    error,
  };
}
