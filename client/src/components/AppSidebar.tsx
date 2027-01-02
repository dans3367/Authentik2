import { Link, useLocation } from "wouter";
import { prefetchOn } from "@/lib/routePrefetch";
import { useTranslation } from "react-i18next";
import { Building2, ChevronDown, ChevronRight, CreditCard, LogOut, Mail, Moon, Settings, User } from "lucide-react";
import { NavigationDropdown, useAppNavigation } from "@/components/AppNavigation";
import logoUrl from "@assets/logo.png";
import { cn } from "@/lib/utils";
import { Avatar, CompanyLogo, personalName } from "@/components/Avatar";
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
import { useCompanyProfile, usePersonalPhoto } from "@/hooks/useCompanyProfile";
import { usePermissions } from "@/hooks/usePermissions";
import { useTheme } from "@/contexts/ThemeContext";

export function AppSidebar({ onAddContact }: { onAddContact: () => void }) {
  const { user } = useReduxAuth();
  const { t } = useTranslation();
  const { primary, utilities } = useAppNavigation(onAddContact);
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
                {[...primary, ...utilities].map((item) => (
                  <SidebarMenuItem
                    key={item.name}
                    className={item === utilities[0] ? "border-t pt-2" : undefined}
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

  const { permissions } = usePermissions();
  const { data: company } = useCompanyProfile();
  const photo = usePersonalPhoto(user?.avatarUrl);

  const handleLogout = async () => {
    await logout();
    // Hard redirect to fully reset all React state — prevents stale user data in components
    window.location.href = "/auth";
  };
  if (!user) {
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
          <Avatar user={user} photo={photo} className="size-9 ring-2 ring-white/80" />
          <ChevronDown className="size-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="bottom"
        align="end"
        className="nl-account-menu w-72 rounded-2xl p-1.5 overscroll-contain shadow-lg"
        collisionPadding={12}
        sideOffset={8}
      >
        <div className="flex items-center gap-3 px-3 py-3">
          <Avatar user={user} photo={photo} />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">{personalName(user)}</p>
            <p className="truncate text-xs text-[var(--nl-muted)]">{user.email}</p>
          </div>
        </div>
        <DropdownMenuItem onSelect={() => setLocation("/profile")} className={menuItem}>
          <User /> {t("userMenu.viewProfile")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setLocation("/profile?tab=preferences")} className={menuItem}>
          <Settings /> {t("userMenu.accountSettings")}
        </DropdownMenuItem>
        <DarkModeItem />

        <DropdownMenuSeparator className="mx-2 my-1.5 bg-[var(--nl-line)]" />
        <CompanyIdentity name={company?.name || t("userMenu.company")} />
        <DropdownMenuItem onSelect={() => setLocation("/company")} className={menuItem}>
          {company?.accountType === "individual"
            ? <><User /> {t("userMenu.individualProfile")}</>
            : <><Building2 /> {t("userMenu.companyProfile")}</>}
        </DropdownMenuItem>
        {(user.role === "Owner" || user.role === "Administrator") && (
          <DropdownMenuItem onSelect={() => setLocation("/management?tab=sender")} className={menuItem}>
            <Mail /> {t("management.tabs.sender")}
          </DropdownMenuItem>
        )}
        {permissions["billing.view"] === true && (
          <DropdownMenuItem onSelect={() => setLocation("/company?tab=subscription")} className={menuItem}>
            <CreditCard /> {t("userMenu.billing")}
          </DropdownMenuItem>
        )}

        <DropdownMenuSeparator className="mx-2 my-1.5 bg-[var(--nl-line)]" />
        <DropdownMenuItem onSelect={handleLogout} className={cn(menuItem, "text-red-600 focus:text-red-600 dark:text-red-400")}>
          <LogOut /> {t("userMenu.logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const menuItem = "cursor-pointer gap-3 rounded-lg px-3 py-2.5 font-medium";

function DarkModeItem() {
  const { theme, toggleTheme } = useTheme();
  const { t } = useTranslation();
  const dark = theme === "dark";

  const handleToggle = (event: Event) => {
    // Keep the menu open so the switch is seen changing
    event.preventDefault();
    toggleTheme();
    // Save preference to user profile silently (no toast, no cache invalidation)
    fetch("/api/users/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ theme: dark ? "light" : "dark" }),
    }).catch(() => {});
  };

  return (
    <DropdownMenuItem
      role="menuitemcheckbox"
      aria-checked={dark}
      onSelect={handleToggle}
      className={menuItem}
      data-testid="button-theme-toggle"
    >
      <Moon /> {t("userMenu.darkMode")}
      <span
        aria-hidden="true"
        className={cn(
          "ml-auto flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors",
          dark ? "bg-[var(--nl-ink)]" : "bg-[var(--nl-muted)]",
        )}
      >
        <span className={cn("size-4 rounded-full bg-[var(--nl-panel)] transition-transform", dark && "translate-x-4")} />
      </span>
    </DropdownMenuItem>
  );
}

function CompanyIdentity({ name }: { name: string }) {
  const { plan } = useTenantPlan();
  return (
    <div className="flex items-center gap-3 px-3 py-3">
      <CompanyLogo name={name} />
      <div className="min-w-0">
        <p className="truncate text-sm font-bold">{name}</p>
        <p className="truncate text-xs text-[var(--nl-muted)]">{plan?.name}</p>
      </div>
    </div>
  );
}
