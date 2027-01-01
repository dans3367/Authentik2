import { useLayoutEffect, useRef, type ComponentType, type CSSProperties } from "react";
import {
  designSection,
  designSections,
  managementCategories,
  managementTab,
  managementTabs,
  type DesignSection,
  type ManagementCategory,
  type ManagementTab,
} from "@/lib/managementTabs";
import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "wouter";
import { ArrowUpRight, BookOpen, CalendarDays, Contact, Download, Gauge, Mail, RefreshCw, Users } from "lucide-react";
import { AudienceHeader } from "@/components/Audience";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { AccountUsage, useAccountUsage } from "@/components/ui/account-usage-card";
import { useManagementAccess } from "@/hooks/useManagementAccess";
import { useTenantPlan } from "@/hooks/useTenantPlan";
import { useRefreshCooldown } from "@/hooks/useRefreshCooldown";
import UsersPage from "@/pages/users";
import ShopsPage from "@/pages/shops";
import NewShopPage from "@/pages/shops/new";
import ShopDetailsPage from "@/pages/shops/$id";
import EditShopPage from "@/pages/shops/$id.edit";
import { shopView, shopViewDepth } from "@/lib/shopRoutes";
import { useAuth } from "@/hooks/useAuth";
import ManagementSender from "./management-sender";
import ManagementTags from "@/pages/management-tags";
import ManagementEmailDesign from "@/pages/management-email-design";
import ManagementBlogDesign from "@/pages/management-blog-design";
import ManagementReviewAndSend from "@/pages/management-review-and-send";
import ManagementCustomFields from "@/pages/management-custom-fields";
import ManagementBulkImport, { downloadContactsTemplate } from "@/pages/management-bulk-import";
import { BookingLinkPanel, BookingTemplatePanel } from "./management-bookings";
import ManagementActivityLogs from "@/pages/management-activity-logs";
import "./management-users.css";
import "./management.css";

const panels: Record<Exclude<ManagementTab, "account-usage">, ComponentType> = {
  users: UsersPage,
  shops: ShopsSection,
  tags: ManagementTags,
  design: DesignTab,
  sender: ManagementSender,
  "review-and-send": ManagementReviewAndSend,
  "custom-fields": ManagementCustomFields,
  "bulk-import": ManagementBulkImport,
  "activity-logs": ManagementActivityLogs,
  bookings: BookingLinkPanel,
  "booking-template": BookingTemplatePanel,
};

const tabOrder = Object.keys(managementTabs) as ManagementTab[];

const categoryIcons: Record<ManagementCategory, typeof Mail> = {
  account: Gauge,
  people: Users,
  email: Mail,
  contacts: Contact,
  bookings: CalendarDays,
};

// The Shops tab keeps its new, details and edit pages inside the tab.
function ShopsSection() {
  const [params] = useSearchParams();
  const view = shopView(params);
  if (view.page === "new") return <NewShopPage />;
  if (view.page === "edit") return <EditShopPage />;
  if (view.page === "detail") return <ShopDetailsPage />;
  return <ShopsPage />;
}

// Email and blog design share one tab, with a switch between the two editors.
// Each keeps its own draft, save and reset; switching drops unsaved changes,
// as moving between tabs does.
const designPanels: Record<DesignSection, { icon: typeof Mail; label: string; Panel: ComponentType }> = {
  email: { icon: Mail, label: "management.design.email", Panel: ManagementEmailDesign },
  blog: { icon: BookOpen, label: "management.design.blog", Panel: ManagementBlogDesign },
};

function DesignTab() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const { isLight } = useTenantPlan();
  // The blog shows newsletters, which Light does not include
  const sections = isLight ? designSections.filter((value) => value !== "blog") : designSections;
  const section = isLight ? "email" : designSection(params);
  const { Panel } = designPanels[section];
  const select = (value: DesignSection) => {
    const next = new URLSearchParams(params);
    next.set("tab", "design");
    next.set("design", value);
    setParams(next);
  };
  return (
    <>
      <div className="me-choices mg-design-switch" role="group" aria-label={t("management.tabs.design")}>
        {sections.map((value) => {
          const { icon: Icon, label } = designPanels[value];
          return (
            <button key={value} type="button" aria-pressed={section === value} onClick={() => select(value)}>
              <Icon size={16} />
              {t(label)}
            </button>
          );
        })}
      </div>
      <div key={section} className="mg-design-panel">
        <Panel />
      </div>
    </>
  );
}

// Remembers which way the user moved, so the incoming panel slides in from the
// side they came from: across the tab order, and deeper into a tab's sub pages.
function useSlideDirection(position: number) {
  const last = useRef({ position, dir: 1 });
  if (last.current.position !== position) {
    last.current = { position, dir: position > last.current.position ? 1 : -1 };
  }
  return last.current.dir;
}

// Keeps the highlight pill under the open category, measured from the DOM so it
// can glide between buttons of different widths.
function useCategoryPill(active: ManagementCategory, count: number) {
  const list = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const host = list.current;
    const bar = pill.current;
    if (!host || !bar) return;
    const place = () => {
      const button = host.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (!button || !button.offsetWidth) return;
      bar.style.setProperty("--pill-x", `${button.offsetLeft}px`);
      bar.style.setProperty("--pill-w", `${button.offsetWidth}px`);
      if (!bar.dataset.ready) requestAnimationFrame(() => (bar.dataset.ready = "true"));
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(host);
    return () => observer.disconnect();
  }, [active, count]);
  return { list, pill };
}

const userQueries = new Set([
  "/api/users",
  "/api/users/stats",
  "/api/users/limits",
  "/api/roles",
  "/api/roles/users",
]);
const shopQueries = new Set(["/api/shops"]);
const activityQueries = new Set(["activity-logs"]);
const refreshKeys: Record<Exclude<ManagementTab, "bulk-import" | "sender">, Set<string>> = {
  "account-usage": new Set([
    "/api/account-usage",
    "/api/subscription/plans",
    "/api/subscription/image-storage",
  ]),
  users: userQueries,
  shops: shopQueries,
  tags: new Set(["/api/contact-tags"]),
  design: new Set(["/api/master-email-design", "/api/blog-design", "/api/blog-design/address"]),
  "review-and-send": new Set([
    "/api/newsletters/reviewer-settings",
    "/api/newsletters/send-confirmation-settings",
    "/api/users",
  ]),
  "custom-fields": new Set(["/api/contact-custom-fields"]),
  "activity-logs": activityQueries,
  bookings: new Set(["/api/availability"]),
  "booking-template": new Set(["/api/availability", "/api/availability/branding"]),
};

function RefreshQueries({ tab, keys }: { tab: string; keys: Set<string> }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const filters = {
    predicate: (query: { queryKey: readonly unknown[] }) => keys.has(String(query.queryKey[0])),
  };
  const busy = useIsFetching(filters) > 0;
  const { refresh, coolingDown, cooldownTitle } = useRefreshCooldown(`management:${tab}`, () =>
    client.refetchQueries({ ...filters, type: "active" }),
  );
  return (
    <button
      className="nl-btn"
      disabled={busy || coolingDown}
      title={cooldownTitle}
      onClick={refresh}
    >
      <RefreshCw size={16} className={busy ? "animate-spin" : ""} />
      {t("management.accountUsage.refresh")}
    </button>
  );
}

export default function ManagementPage() {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const { shopsTab, usersTab, canManagePlan } = useManagementAccess();
  const { isLight, hasAppointments } = useTenantPlan();
  const { user } = useAuth();
  const visibleTabs = tabOrder.filter((tab) => {
    if (tab === "shops" || tab === "tags") return shopsTab;
    if (tab === "sender") return user?.role === "Owner" || user?.role === "Administrator";
    if (tab === "users") return usersTab;
    if (managementTabs[tab].category === "bookings") return hasAppointments;
    if (tab === "review-and-send") return !isLight; // Newsletter settings
    return true;
  });
  const requested = managementTab(params);
  const active = visibleTabs.includes(requested) ? requested : "account-usage";
  const usage = useAccountUsage(active === "account-usage");
  const category = managementTabs[active].category;
  // A category with nothing this person may open is left out
  const categories = managementCategories.flatMap((value) => {
    const pages = visibleTabs
      .filter((tab) => managementTabs[tab].category === value)
      .map((tab) => ({ value: tab, label: t(`management.tabs.${managementTabs[tab].label}`) }));
    return pages.length ? [{ value, label: t(`management.categories.${value}`), Icon: categoryIcons[value], pages }] : [];
  });
  const current = categories.find(({ value }) => value === category);
  const selectSection = (value: string) => {
    const next = new URLSearchParams(params);
    next.set("tab", value);
    next.delete("shop");
    next.delete("view");
    next.delete("entityType");
    next.delete("design");
    setParams(next);
  };

  const subView = active === "shops" ? shopView(params) : null;
  const design = active === "design" ? designSection(params) : null;
  const depth = subView ? shopViewDepth(subView) : design ? designSections.indexOf(design) : 0;
  const slideDir = useSlideDirection(tabOrder.indexOf(active) * 10 + depth);
  const panelKey = subView ? `${active}:${subView.page}:${"id" in subView ? subView.id : ""}` : active;
  const { list, pill } = useCategoryPill(category, categories.length);
  const Panel = active === "account-usage" ? null : panels[active];

  return (
    <div className="nl-width nl-page management-page" lang={i18n.language}>
      <AudienceHeader
        title={t("management.title")}
        illustration={
          <img
            className="w-[1.6em] h-auto shrink-0"
            src="/images/management-toolbox.svg"
            alt=""
            width="200"
            height="144"
          />
        }
      >
        {active === "bulk-import" ? (
          <div className="nl-actions">
            <button className="nl-btn" onClick={downloadContactsTemplate}>
              <Download size={16} />
              {t("management.bulkImport.template")}
            </button>
            <Link href="/contacts" className="nl-btn nl-primary">
              <Users size={16} />
              {t("management.bulkImport.viewContacts")}
              <ArrowUpRight size={18} />
            </Link>
          </div>
        ) : (
          <div className="nl-actions">
            {active !== "sender" && <RefreshQueries tab={active} keys={refreshKeys[active]} />}
            {canManagePlan && (
              <Link href="/company?tab=subscription" className="nl-btn nl-primary">
                {t("management.accountUsage.managePlan")}
                <ArrowUpRight size={18} />
              </Link>
            )}
          </div>
        )}
      </AudienceHeader>
      <Tabs value={active} onValueChange={selectSection} className="mg-sections">
        <div className="mg-menu">
          <div ref={list} className="mg-categories" role="group" aria-label={t("management.title")}>
            <span ref={pill} className="mg-category-pill" aria-hidden />
            {categories.map(({ value, label, Icon, pages }) => (
              <button
                key={value}
                type="button"
                aria-pressed={value === category}
                onClick={() => value !== category && selectSection(pages[0].value)}
              >
                <Icon size={15} aria-hidden />
                {label}
              </button>
            ))}
          </div>
          <TabsList className="mg-tabs" aria-label={current?.label}>
            {current?.pages.map(({ value, label }) => (
              <TabsTrigger key={value} value={value}>
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <Select value={active} onValueChange={selectSection}>
          <SelectTrigger className="mg-picker" aria-label={t("management.title")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="ct-pop">
            {categories.map(({ value, label, pages }) => (
              <SelectGroup key={value}>
                <SelectLabel className="mg-picker-label">{label}</SelectLabel>
                {pages.map((page) => (
                  <SelectItem key={page.value} value={page.value}>
                    {page.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
        <TabsContent
          key={panelKey}
          value={active}
          className="mg-content"
          style={{ "--slide-dir": slideDir } as CSSProperties}
        >
          {Panel ? <Panel /> : <AccountUsage query={usage} canManagePlan={canManagePlan} />}
        </TabsContent>
      </Tabs>
    </div>
  );
}
