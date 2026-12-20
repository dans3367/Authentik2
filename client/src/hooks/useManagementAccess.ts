import { usePermissions } from "@/hooks/usePermissions";
import { useTenantPlan } from "@/hooks/useTenantPlan";

// Management tabs and the newsletter search shortcuts share the same visibility rules.
export function useManagementAccess() {
  const { permissions, hasPermission } = usePermissions();
  const { canManageUsers, maxShops } = useTenantPlan();
  return {
    canViewShops: (maxShops == null || maxShops > 0) && hasPermission("shops.view"),
    canViewUsers: canManageUsers && hasPermission("users.view"),
    canManagePlan: permissions["billing.view"] === true && permissions["billing.manage_subscription"] === true,
  };
}
