import { useQuery } from "@tanstack/react-query";
import type { PlanFeatureSet } from "@shared/planFeatures";

export interface TenantPlanData {
  plan: {
    name: string;
    maxUsers: number | null;
    maxShops: number | null;
    monthlyEmailLimit: number | null;
    allowUsersManagement: boolean;
    allowRolesManagement: boolean;
    featureSet: PlanFeatureSet;
    subscriptionStatus: string | null;
  };
  usage: {
    emails: {
      current: number;
      limit: number | null;
      remaining: number | null;
      canSend: boolean;
    };
    shops: {
      current: number;
      limit: number | null;
      canAdd: boolean;
    };
    users: {
      current: number;
      limit: number | null;
      canAdd: boolean;
    };
  };
}

export function useTenantPlan() {
  const { data, isLoading, error, refetch } = useQuery<TenantPlanData>({
    queryKey: ["/api/subscription/tenant-plan"],
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
    retry: 1,
  });

  // Don't apply restrictive defaults during loading or error states
  const hasData = !isLoading && !error && data;

  return {
    plan: data?.plan ?? null,
    usage: data?.usage ?? null,
    isLoading,
    error,
    refetch,

    // Convenience booleans - only apply restrictive defaults when data is loaded
    planName: data?.plan?.name ?? "Free Plan",
    /** Light: contacts, birthdays and yearly contact only (see @shared/planFeatures) */
    isLight: data?.plan?.featureSet === "light",
    /** What the dashboard checks before it shows appointments. Only Light goes without them. */
    hasAppointments: data?.plan?.featureSet !== "light",
    canManageUsers: hasData ? (data.plan?.allowUsersManagement ?? false) : true,
    canManageRoles: hasData ? (data.plan?.allowRolesManagement ?? false) : true,
    canAddShops: hasData ? (data.usage?.shops?.canAdd ?? false) : true,
    canSendEmails: hasData ? (data.usage?.emails?.canSend ?? false) : true,
    canAddUsers: hasData ? (data.usage?.users?.canAdd ?? false) : true,
    emailsRemaining: data?.usage?.emails?.remaining ?? 0,
    /** null while loading and on plans with unlimited shops */
    maxShops: hasData ? (data.plan ? data.plan.maxShops : 0) : null,
    maxUsers: data?.plan?.maxUsers ?? 1,
    monthlyEmailLimit: data?.plan?.monthlyEmailLimit ?? 100,
  };
}
