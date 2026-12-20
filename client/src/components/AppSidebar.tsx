import { Link, useLocation } from "wouter";
import { prefetchOn } from "@/lib/routePrefetch";
import { useTranslation } from "react-i18next";
import { ChevronDown, ChevronRight, CreditCard, LogOut, Settings, User } from "lucide-react";
import { NavigationDropdown, useAppNavigation } from "@/components/AppNavigation";
import logoUrl from "@assets/logo.png";
import { cn } from "@/lib/utils";
import { Avatar as CustomAvatar } from "@/components/Avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { useReduxAuth, useReduxLogout } from "@/hooks/useReduxAuth";
import { useTenantPlan } from "@/hooks/useTenantPlan";

// Extended user type to include custom fields
interface ExtendedUser {
  id: string;
  email: string;
  name: string;
  role?: string;
  firstName?: string;
  lastName?: string;
  theme?: string;
  menuExpanded?: boolean;
  tenantId?: string;
  avatarUrl?: string | null;
}

export function AppSidebar({ onAddContact }: { onAddContact: () => void }) {
  const { user } = useReduxAuth();
  const { t } = useTranslation();
  const { primary, management } = useAppNavigation(onAddContact);
  const { state, isMobile } = useSidebar();
  if (!user || isMobile) return null;
  const isCollapsed = state === "collapsed";

  return (
    <Sidebar variant="sidebar" collapsible="icon">
      <SidebarHeader>
        <div
          className={cn(
            "flex items-center transition-all duration-300",
            isCollapsed ? "justify-center" : "justify-start",
          )}
        >
          <div className="bg-indigo-600 dark:bg-indigo-500 rounded-2xl p-2 flex items-center justify-center">
            <img
              src={logoUrl}
              alt="Company Logo"
              className="w-8 h-8 object-contain filter brightness-0 invert"
            />
          </div>
          {!isCollapsed && (
            <div className="ml-3 flex flex-col">
              <span className="text-sidebar-foreground font-semibold text-lg">SaaS Platform</span>
              <span className="text-sidebar-foreground/60 text-sm font-bold">Management Suite</span>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup className="mt-6">
          <SidebarGroupLabel className="mb-4 text-left px-3">{t("newsletter.ui.menu")}</SidebarGroupLabel>
          <SidebarGroupContent>
            <nav aria-label={t("newsletter.ui.menu")}>
              <SidebarMenu className="w-full space-y-1">
                {[...primary, management].map((item) => (
                  <SidebarMenuItem
                    key={item.name}
                    className={item === management ? "border-t pt-2" : undefined}
                  >
                    {"children" in item ? (
                      <NavigationDropdown group={item} side="right">
                        <SidebarMenuButton isActive={item.active} aria-label={item.name} tooltip={item.name}>
                          <item.icon />
                          {!isCollapsed && (
                            <>
                              <span>{item.name}</span>
                              <ChevronRight className="ml-auto" />
                            </>
                          )}
                        </SidebarMenuButton>
                      </NavigationDropdown>
                    ) : (
                      <SidebarMenuButton asChild isActive={item.active} tooltip={item.name}>
                        <Link
                          href={item.href}
                          aria-label={item.name}
                          aria-current={item.active ? "page" : undefined}
                          {...prefetchOn(item.href)}
                        >
                          <item.icon />
                          {!isCollapsed && <span>{item.name}</span>}
                        </Link>
                      </SidebarMenuButton>
                    )}
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </nav>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}

export function AccountMenu() {
  const [, setLocation] = useLocation();
  const { user } = useReduxAuth();
  const { logout } = useReduxLogout();
  const { t } = useTranslation();

  // Cast user to extended type to access custom fields
  const extendedUser = user as ExtendedUser | null;

  // Fetch tenant plan data for all users
  const { planName } = useTenantPlan();

  const handleLogout = async () => {
    await logout();
    // Hard redirect to fully reset all React state — prevents stale user data in components
    window.location.href = "/auth";
  };
  if (!extendedUser) {
    return null;
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t("userMenu.tooltip")}
          className="flex items-center gap-2 rounded-full"
        >
          <CustomAvatar user={extendedUser} size="md" className="size-9 ring-2 ring-white/80" />
          <ChevronDown className="size-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="bottom"
        align="end"
        className="nl-account-menu w-64 rounded-xl p-0 overscroll-contain shadow-lg"
        collisionPadding={12}
        sideOffset={8}
      >
        {/* User Profile Header */}
        <div className="flex items-start gap-3 px-4 pt-4 pb-3 border-b border-gray-200 dark:border-gray-800">
          <CustomAvatar
            user={extendedUser}
            size="md"
            className="w-10 h-10 flex-shrink-0 ring-2 ring-gray-200 dark:ring-gray-700"
          />
          <div className="flex flex-col min-w-0">
            <h3 className="font-semibold text-gray-900 dark:text-gray-100 text-sm leading-tight truncate">
              {extendedUser.firstName || extendedUser.name} {extendedUser.lastName || ""}
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{extendedUser.email}</p>
            {planName && (
              <span
                className={cn(
                  "inline-block mt-1 w-fit px-2 py-px rounded-full text-[10px] font-medium",
                  planName.toLowerCase().includes("pro")
                    ? "bg-gray-900 text-white dark:bg-white dark:text-gray-900"
                    : planName.toLowerCase().includes("plus")
                      ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300"
                      : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
                )}
              >
                {planName}
              </span>
            )}
          </div>
        </div>

        {/* Menu Items */}
        <div className="py-1 px-1">
          <DropdownMenuItem
            onSelect={() => setLocation("/profile")}
            className="cursor-pointer flex items-center gap-3 px-3 py-2 rounded-md"
          >
            <User className="h-4 w-4 text-gray-500 dark:text-gray-400" />
            <span className="text-sm">{t("userMenu.viewProfile") || "View Profile"}</span>
          </DropdownMenuItem>

          <DropdownMenuItem
            onSelect={() => setLocation("/profile?tab=subscription")}
            className="cursor-pointer flex items-center gap-3 px-3 py-2 rounded-md"
          >
            <CreditCard className="h-4 w-4 text-gray-500 dark:text-gray-400" />
            <span className="text-sm">{t("userMenu.billing") || "Billing"}</span>
          </DropdownMenuItem>

          <DropdownMenuItem
            onSelect={() => setLocation("/company")}
            className="cursor-pointer flex items-center gap-3 px-3 py-2 rounded-md"
          >
            <Settings className="h-4 w-4 text-gray-500 dark:text-gray-400" />
            <span className="text-sm">{t("userMenu.accountSettings") || "Account Settings"}</span>
          </DropdownMenuItem>
        </div>

        <DropdownMenuSeparator className="bg-gray-200 dark:bg-gray-800 mx-3" />

        {/* Logout */}
        <div className="py-1 px-1">
          <DropdownMenuItem
            onSelect={handleLogout}
            className="cursor-pointer flex items-center gap-3 px-3 py-2 rounded-md text-red-500 hover:text-red-600 focus:text-red-600 dark:text-red-400 dark:hover:text-red-300"
          >
            <LogOut className="h-4 w-4" />
            <span className="text-sm">{t("userMenu.logout") || "Log out"}</span>
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
