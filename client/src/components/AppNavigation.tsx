import type { ReactElement } from "react";
import { Link, useLocation } from "wouter";
import { useTranslation } from "react-i18next";
import {
  CalendarDays,
  ChartNoAxesColumn,
  ClipboardList,
  FileText,
  Gift,
  LayoutDashboard,
  Mail,
  Megaphone,
  Newspaper,
  Settings,
  Sparkles,
  Stamp,
  Tags,
  Target,
  UserCheck,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { prefetchOn } from "@/lib/routePrefetch";
import { usePermissions } from "@/hooks/usePermissions";
import { useTenantPlan } from "@/hooks/useTenantPlan";
import { lightPlanPageBlock } from "@shared/planFeatures";

type NavEntry = { name: string; icon: LucideIcon; active: boolean };
export type NavLink = NavEntry & { href: string };
type NavAction = NavEntry & { onSelect: () => void };
type NavGroup = NavEntry & { children: NavItem[] };
export type NavItem = NavLink | NavAction | NavGroup;

// Leaves out what the Light plan does not include, and groups left empty by that.
function lightNavigation<T extends NavItem>(items: T[]): T[] {
  return items.flatMap((item): T[] => {
    if ("children" in item) {
      const children = lightNavigation(item.children);
      return children.length ? [{ ...item, children }] : [];
    }
    return "href" in item && lightPlanPageBlock(item.href) ? [] : [item];
  });
}

export function useAppNavigation(onAddContact: () => void) {
  const { t } = useTranslation();
  const { hasPermission } = usePermissions();
  const { isLight } = useTenantPlan();
  const [location] = useLocation();
  const path = location.replace(/\/$/, "");
  const matches = (href: string) => path === href || path.startsWith(href + "/");
  const link = (name: string, icon: LucideIcon, href: string, active = matches(href)): NavLink => ({
    name,
    icon,
    href,
    active,
  });
  const group = (name: string, icon: LucideIcon, children: NavItem[]): NavGroup => ({
    name,
    icon,
    children,
    active: children.some((child) => child.active),
  });

  const primary = [
    link(
      t("navigation.dashboard"),
      LayoutDashboard,
      "/dashboard",
      ["", "/dashboard", "/live-activity"].includes(path),
    ),
    group(t("newsletter.ui.audience"), Users, [
      link(t("navigation.contacts"), UserCheck, "/contacts"),
      link(t("navigation.segmentation"), Target, "/segmentation"),
      link(t("navigation.composeEmail"), Mail, "/email-compose"),
      { name: t("emailContacts.addContact"), icon: UserPlus, onSelect: onAddContact, active: false },
    ]),
    group(t("newsletter.ui.campaigns"), Megaphone, [
      link(
        t("navigation.newsletter"),
        Newspaper,
        "/newsletter",
        matches("/newsletter") || matches("/newsletters"),
      ),
      link(t("navigation.promotions"), Megaphone, "/promotion-campaigns"),
      ...(hasPermission("newsletters.create")
        ? [link(t("navigation.promoStudio"), Sparkles, "/promotions/generate")] : []),
      link(t("navigation.offers"), Tags, "/promotions", matches("/promotions") && !matches("/promotions/generate")),
      ...(hasPermission("loyalty.manage") || hasPermission("loyalty.checkout")
        ? [link(t("navigation.loyalty"), Stamp, "/loyalty")] : []),
      link(t("navigation.cards"), Gift, "/cards"),
      link(t("navigation.emailTemplates"), FileText, "/templates"),
    ]),
    link(t("navigation.forms"), ClipboardList, "/forms"),
    link(t("navigation.reminders"), CalendarDays, "/appointments"),
  ];
  // Shown as icons after the main items.
  const utilities = [
    link(t("navigation.analytics"), ChartNoAxesColumn, "/analytics"),
    link(
      t("navigation.management"),
      Settings,
      "/management",
      matches("/management") || matches("/shops") || matches("/users"),
    ),
  ];
  return isLight
    ? { primary: lightNavigation(primary), utilities: lightNavigation(utilities) }
    : { primary, utilities };
}

export function navigationLinks(items: NavItem[]): NavLink[] {
  return items.flatMap((item) =>
    "children" in item
      ? navigationLinks(item.children)
      : "href" in item
        ? [item]
        : [],
  );
}

const menuClass = "nl-nav-menu rounded-2xl p-1.5 w-56 overscroll-contain shadow-lg";

function MenuItems({ items }: { items: NavItem[] }) {
  return items.map((item) => {
    const label = (
      <>
        <item.icon />
        {item.name}
      </>
    );
    if ("children" in item) {
      return (
        <DropdownMenuSub key={item.name}>
          <DropdownMenuSubTrigger className={item.active ? "is-current" : undefined}>
            {label}
          </DropdownMenuSubTrigger>
          <DropdownMenuPortal>
            <DropdownMenuSubContent className={`${menuClass} z-[20002]`} sideOffset={6} collisionPadding={12}>
              <MenuItems items={item.children} />
            </DropdownMenuSubContent>
          </DropdownMenuPortal>
        </DropdownMenuSub>
      );
    }
    if ("onSelect" in item) {
      return (
        <div key={item.name}>
          <DropdownMenuSeparator className="mx-1 bg-border" />
          <DropdownMenuItem onSelect={item.onSelect} data-testid="button-add-contact">
            {label}
          </DropdownMenuItem>
        </div>
      );
    }
    return (
      <DropdownMenuItem key={item.href} asChild>
        <Link href={item.href} aria-current={item.active ? "page" : undefined} {...prefetchOn(item.href)}>
          {label}
        </Link>
      </DropdownMenuItem>
    );
  });
}

export function NavigationDropdown({
  group,
  children,
  side = "bottom",
}: {
  group: NavGroup;
  children: ReactElement;
  side?: "bottom" | "right";
}) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent
        className={menuClass}
        side={side}
        align={side === "right" ? "start" : "center"}
        sideOffset={side === "right" ? 8 : 14}
        collisionPadding={12}
      >
        <MenuItems items={group.children} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
