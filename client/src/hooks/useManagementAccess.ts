import { usePermissions } from "@/hooks/usePermissions";
import { useTenantPlan } from "@/hooks/useTenantPlan";

// Shortcuts elsewhere (the newsletter search) only offer what the plan includes.
// The management tabs follow permissions alone: on a plan without users, that tab
// opens on its own upgrade prompt, and Shops still shows the account's default shop.
export function useManagementAccess() {
  const { permissions, hasPermission } = usePermissions();
  const { canManageUsers, maxShops } = useTenantPlan();
  const shopsTab = hasPermission("shops.view");
  const usersTab = hasPermission("users.view");
  return {
    shopsTab,
    usersTab,
    canViewShops: (maxShops == null || maxShops > 0) && shopsTab,
    canViewUsers: canManageUsers && usersTab,
    canManagePlan: permissions["billing.view"] === true && permissions["billing.manage_subscription"] === true,
  };
}
