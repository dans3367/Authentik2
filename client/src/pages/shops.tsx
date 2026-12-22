import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import {
  AlertCircle,
  ArrowUpRight,
  Eye,
  Mail,
  MapPin,
  MoreVertical,
  Pencil,
  Phone,
  Plus,
  Power,
  RefreshCw,
  Search,
  ShieldAlert,
  Store,
  Trash2,
  User,
  Lock,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { UsageMeter } from "@/components/ui/account-usage-card";
import { ShopsShell } from "@/components/ShopsShell";
import { useToast } from "@/hooks/use-toast";
import { useManagementAccess } from "@/hooks/useManagementAccess";
import { usePermissions } from "@/hooks/usePermissions";
import { useRefreshCooldown } from "@/hooks/useRefreshCooldown";
import { useTenantPlan } from "@/hooks/useTenantPlan";
import { formatPhoneForDisplay } from "@/lib/phone";
import { apiRequest } from "@/lib/queryClient";
import { useShopRoutes } from "@/lib/shopRoutes";
import { PanelState } from "@/pages/management-panel-parts";
import {
  managerName,
  shopStatus,
  shopStatuses,
  ShopCategory,
  ShopLogo,
  ShopStatus,
  type ShopStatusValue,
} from "@/pages/shops/shop-parts";
import type { ShopWithManager } from "@shared/schema";
import "./management-users.css";
import "./shops.css";

interface ShopLimits {
  currentShops: number;
  maxShops: number | null;
  canAddShop: boolean;
  planName: string;
}

interface ShopsResponse {
  shops: ShopWithManager[];
  limits: ShopLimits;
  pagination?: { pages: number };
}

const SUBSCRIPTION_PAGE = "/company?tab=subscription";
/** Every shop, so that search, filters and their counts work on the whole list. */
async function fetchShops(): Promise<ShopsResponse> {
  const page = async (number: number): Promise<ShopsResponse> => {
    const params = new URLSearchParams({ includeSuspended: "true", limit: "100", page: String(number) });
    return (await apiRequest("GET", `/api/shops?${params}`)).json();
  };
  const first = await page(1);
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, (first.pagination?.pages ?? 1) - 1) }, (_, i) => page(i + 2)),
  );
  return { ...first, shops: [first, ...rest].flatMap(({ shops }) => shops) };
}

function ShopSlots({ limits, canCreate }: { limits: ShopLimits; canCreate: boolean }) {
  const { t, i18n } = useTranslation();
  const routes = useShopRoutes();
  const { canManagePlan } = useManagementAccess();
  const { currentShops, maxShops, canAddShop, planName } = limits;
  const count = (value: number) => value.toLocaleString(i18n.language);
  const remaining = maxShops === null ? null : Math.max(0, maxShops - currentShops);
  return (
    <section className="ms-slots" aria-labelledby="ms-slots-title" data-testid="shop-slots">
      <span className="ct-icon">
        <Store size={21} />
      </span>
      <div className="ms-slots-count">
        <h2 id="ms-slots-title">{t("shops.stats.shopSlots")}</h2>
        <p>
          <strong>{count(currentShops)}</strong>
          <span>/ {maxShops === null ? t("shops.stats.unlimited") : count(maxShops)}</span>
        </p>
      </div>
      <div className="ms-slots-meter">
        <p>
          <span>{planName}</span>
          {remaining !== null && (
            <span>
              {remaining === 0
                ? t("management.accountUsage.full")
                : t("management.accountUsage.remaining", { count: remaining, amount: count(remaining) })}
            </span>
          )}
        </p>
        {maxShops !== null && <UsageMeter current={currentShops} limit={maxShops} blocks />}
      </div>
      {/* The standalone page has Add Shop in its header */}
      {canAddShop
        ? canCreate &&
          routes.embedded && (
            <Link href={routes.create} className="nl-btn nl-primary">
              <Plus size={18} />
              {t("shops.addShop")}
            </Link>
          )
        : canManagePlan && (
            <Link href={SUBSCRIPTION_PAGE} className="nl-btn nl-primary">
              {t("shops.moreShops.upgrade")}
              <ArrowUpRight size={18} />
            </Link>
          )}
    </section>
  );
}

function MoreShopsCard({ planName }: { planName: string }) {
  const { t } = useTranslation();
  return (
    <section className="ms-upgrade" data-testid="card-more-shops">
      <span className="ct-icon">
        <Store size={21} />
      </span>
      <div>
        <h3>{t("shops.moreShops.title")}</h3>
        <p>{t("shops.moreShops.description", { planName })}</p>
      </div>
      <Link href={SUBSCRIPTION_PAGE} className="nl-btn nl-primary">
        {t("shops.moreShops.upgrade")}
        <ArrowUpRight size={18} />
      </Link>
    </section>
  );
}

function ShopRow({
  shop,
  canEdit,
  canToggle,
  canDelete,
  onToggle,
  onDelete,
}: {
  shop: ShopWithManager;
  canEdit: boolean;
  canToggle: boolean;
  canDelete: boolean;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  const routes = useShopRoutes();
  const status = shopStatus(shop);
  const locked = status === "locked";
  const manager = managerName(shop);
  const place = [shop.city, shop.state].filter(Boolean).join(", ") || shop.country;

  return (
    <li className="ms-shop" data-status={status}>
      <div className="ms-name">
        <ShopLogo shop={shop} />
        <div>
          <h3>
            {/* Stretched over the row, so that all of it opens the shop */}
            <Link href={routes.detail(shop.id)}>{shop.name}</Link>
            {shop.isDefault && <span className="ms-main">{t("shops.mainShop")}</span>}
          </h3>
          <p>
            <ShopCategory shop={shop} />
          </p>
        </div>
      </div>
      <p className="ms-detail" data-empty={!place}>
        <MapPin size={15} aria-hidden />
        <span>
          {place || t("shops.notSpecified")}
          {shop.address && <small>{shop.address}</small>}
        </span>
      </p>
      <div className="ms-contact">
        {shop.phone && (
          <a href={`tel:${shop.phone}`}>
            <Phone size={14} aria-hidden />
            <span>{formatPhoneForDisplay(shop.phone)}</span>
          </a>
        )}
        {shop.email && (
          <a href={`mailto:${shop.email}`}>
            <Mail size={14} aria-hidden />
            <span>{shop.email}</span>
          </a>
        )}
      </div>
      <p className="ms-detail" data-empty={!manager}>
        <User size={15} aria-hidden />
        <span>{manager ?? t("shops.form.noManager")}</span>
      </p>
      <ShopStatus shop={shop} />
      {/* Not modal: a modal menu that opens the delete dialog leaves the page unclickable after it */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button type="button" className="ms-menu" aria-label={t("shops.actions.menu", { name: shop.name })}>
            <MoreVertical size={17} aria-hidden />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="ct-pop">
          <DropdownMenuItem asChild>
            <Link href={routes.detail(shop.id)}>
              <Eye />
              {t("shops.actions.viewShop")}
            </Link>
          </DropdownMenuItem>
          {canEdit && !locked && (
            <DropdownMenuItem asChild>
              <Link href={routes.edit(shop.id)}>
                <Pencil />
                {t("shops.actions.editShop")}
              </Link>
            </DropdownMenuItem>
          )}
          {canToggle && !locked && (
            <DropdownMenuItem onClick={onToggle}>
              <Power />
              {t(shop.status === "active" ? "shops.actions.setInactive" : "shops.actions.setActive")}
            </DropdownMenuItem>
          )}
          {canDelete && !shop.isDefault && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-red-600 focus:text-red-600 dark:text-red-400" onClick={onDelete}>
                <Trash2 />
                {t("shops.actions.deleteShop")}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}

export default function ShopsPage() {
  const { t, i18n } = useTranslation();
  const routes = useShopRoutes();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ShopStatusValue | "all">("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  // Kept after closing, so the name stays in the dialog while it fades out
  const [deleting, setDeleting] = useState<{ shop: ShopWithManager; open: boolean } | null>(null);
  const { maxShops, planName } = useTenantPlan();
  const { hasPermission, isLoading: permissionsLoading } = usePermissions();
  const canViewShops = hasPermission("shops.view");
  // A limit of 0 (Free, Light, Basic) still leaves the account its default shop, to
  // view and edit only. maxShops is null while loading and on unlimited plans.
  const defaultShopOnly = maxShops === 0;
  const canCreateShops = !defaultShopOnly && hasPermission("shops.create");
  const canEditShops = hasPermission("shops.edit");
  const canDeleteShops = !defaultShopOnly && hasPermission("shops.delete");
  const canToggleShops = !defaultShopOnly && hasPermission("shops.toggle_status");

  const { data, isLoading, error, isFetching, refetch } = useQuery<ShopsResponse>({
    queryKey: ["/api/shops", "manage"],
    queryFn: fetchShops,
    enabled: canViewShops,
  });
  const { refresh, coolingDown, cooldownTitle } = useRefreshCooldown("management:shops", refetch);

  const toggleStatus = useMutation({
    mutationFn: (shop: ShopWithManager) =>
      apiRequest("PATCH", `/api/shops/${shop.id}/toggle-status`, { isActive: shop.status !== "active" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/shops"] });
      toast({ title: t("common.success"), description: t("shops.toasts.statusUpdated") });
    },
    onError: () =>
      toast({ title: t("common.error"), description: t("shops.toasts.updateError"), variant: "destructive" }),
  });

  const deleteShop = useMutation({
    mutationFn: (shop: ShopWithManager) => apiRequest("DELETE", `/api/shops/${shop.id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/shops"] });
      toast({ title: t("common.success"), description: t("shops.toasts.shopDeleted") });
    },
    onError: () =>
      toast({ title: t("common.error"), description: t("shops.toasts.deleteError"), variant: "destructive" }),
  });

  // Main shop first; the server sends the rest newest first
  const shops = useMemo(
    () => [...(data?.shops ?? [])].sort((a, b) => Number(!!b.isDefault) - Number(!!a.isDefault)),
    [data?.shops],
  );
  const categories = [...new Set(shops.map((shop) => shop.category).filter((value): value is string => !!value))];
  // A filter whose last shop has just been changed or deleted no longer has a button to undo it
  const status = statusFilter !== "all" && shops.some((shop) => shopStatus(shop) === statusFilter) ? statusFilter : "all";
  const category = categories.includes(categoryFilter) ? categoryFilter : "all";
  const term = search.trim().toLowerCase();
  const digits = term.replace(/\D/g, "");
  const matching = shops.filter(
    (shop) =>
      (category === "all" || shop.category === category) &&
      ([shop.name, shop.address, shop.city, shop.state, shop.email, managerName(shop)].some((value) =>
        value?.toLowerCase().includes(term),
      ) ||
        (digits.length > 2 && !!shop.phone?.replace(/\D/g, "").includes(digits))),
  );
  const visible = matching.filter((shop) => status === "all" || shopStatus(shop) === status);
  const usedStatuses = shopStatuses.filter((value) => shops.some((shop) => shopStatus(shop) === value));
  const singleShop = defaultShopOnly || (data?.limits?.maxShops ?? maxShops) === 1;

  const denied = (
    <PanelState
      icon={ShieldAlert}
      tone="warn"
      title={t("common.permissionDenied", "Permission Denied")}
      description={t(
        "common.permissionDeniedDescription",
        "You do not have permission to view shops. Contact your administrator to request access.",
      )}
    />
  );

  if (permissionsLoading) return null;
  if (!canViewShops) {
    return (
      <ShopsShell>
        <div className="mg-shops ms-shops">{denied}</div>
      </ShopsShell>
    );
  }

  let list;
  if (isLoading) {
    list = (
      <div className="ms-loading" aria-busy="true">
        {!singleShop && <div className="mp-skeleton" />}
        <div className="mp-skeleton" />
      </div>
    );
  } else if (!data) {
    list = error?.message.startsWith("403") ? (
      denied
    ) : (
      <PanelState icon={AlertCircle} tone="warn" title={t("shops.toasts.fetchError")}>
        <button type="button" className="nl-btn" disabled={isFetching} onClick={() => refetch()}>
          <RefreshCw size={16} className={isFetching ? "animate-spin" : ""} />
          {t("management.plans.retry")}
        </button>
      </PanelState>
    );
  } else if (shops.length === 0) {
    list = (
      <PanelState icon={Store} title={t("shops.empty.noShops")} description={t("shops.empty.noShopsDescription")}>
        {canCreateShops && data.limits.canAddShop && (
          <Link href={routes.create} className="nl-btn nl-primary">
            <Plus size={18} />
            {t("shops.empty.createFirstShop")}
          </Link>
        )}
      </PanelState>
    );
  } else if (visible.length === 0) {
    list = (
      <PanelState
        icon={Search}
        tone="plain"
        title={t("shops.empty.noShops")}
        description={t("shops.empty.tryAdjusting")}
      >
        <button
          type="button"
          className="nl-btn"
          onClick={() => {
            setSearch("");
            setStatusFilter("all");
            setCategoryFilter("all");
          }}
        >
          {t("shops.filters.clear")}
        </button>
      </PanelState>
    );
  } else {
    list = (
      <div className="ms-list">
        <div className="ms-shop ms-labels" aria-hidden>
          <span>{t("shops.form.name")}</span>
          <span>{t("shops.columns.location")}</span>
          <span>{t("shops.columns.contact")}</span>
          <span>{t("shops.form.manager")}</span>
          <span>{t("shops.form.status")}</span>
        </div>
        <ul aria-label={t("shops.title")}>
          {visible.map((shop) => (
            <ShopRow
              key={shop.id}
              shop={shop}
              canEdit={canEditShops}
              canToggle={canToggleShops}
              canDelete={canDeleteShops}
              onToggle={() => toggleStatus.mutate(shop)}
              onDelete={() => setDeleting({ shop, open: true })}
            />
          ))}
        </ul>
      </div>
    );
  }

  return (
    <ShopsShell
      actions={
        <>
          <button className="nl-btn" disabled={isFetching || coolingDown} title={cooldownTitle} onClick={refresh}>
            <RefreshCw size={16} className={isFetching ? "animate-spin" : ""} />
            {t("management.accountUsage.refresh")}
          </button>
          {canCreateShops && data?.limits.canAddShop && (
            <Link href={routes.create} className="nl-btn nl-primary">
              <Plus size={18} />
              {t("shops.addShop")}
            </Link>
          )}
        </>
      }
    >
      <div className="mg-shops ms-shops">
        {!singleShop && data && <ShopSlots limits={data.limits} canCreate={canCreateShops && shops.length > 0} />}
        {usedStatuses.includes("locked") && (
          <p className="ms-note">
            <Lock size={15} aria-hidden /> {t("shops.lockedNote")}
          </p>
        )}
        {shops.length > 1 && (
          <div className="ms-toolbar">
            {usedStatuses.length > 1 && (
              <div className="ms-filter" role="group" aria-label={t("shops.filters.filterByStatus")}>
                {(["all", ...usedStatuses] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={status === value}
                    onClick={() => setStatusFilter(value)}
                  >
                    {t(value === "all" ? "shops.filters.all" : `shops.status.${value}`)}
                    <span>
                      {(value === "all"
                        ? matching.length
                        : matching.filter((shop) => shopStatus(shop) === value).length
                      ).toLocaleString(i18n.language)}
                    </span>
                  </button>
                ))}
              </div>
            )}
            <div className="ms-search">
              <Search size={16} aria-hidden />
              <Input
                type="search"
                aria-label={t("shops.filters.searchPlaceholder")}
                placeholder={t("shops.filters.searchPlaceholder")}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            {categories.length > 1 && (
              <Select value={category} onValueChange={setCategoryFilter}>
                <SelectTrigger className="ms-category" aria-label={t("shops.filters.filterByCategory")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="ct-pop">
                  <SelectItem value="all">{t("shops.filters.allCategories")}</SelectItem>
                  {categories.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(`shops.categories.${value}`, { defaultValue: value })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        )}
        {list}
        {singleShop && <MoreShopsCard planName={planName} />}
      </div>

      <AlertDialog
        open={!!deleting?.open}
        onOpenChange={(open) => setDeleting((current) => current && { ...current, open })}
      >
        <AlertDialogContent className="mu-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("shops.deleteDialog.title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("shops.deleteDialog.description", {
                name: deleting?.shop.name,
                interpolation: { escapeValue: false },
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("shops.deleteDialog.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleting && deleteShop.mutate(deleting.shop)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {t("shops.deleteDialog.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ShopsShell>
  );
}
