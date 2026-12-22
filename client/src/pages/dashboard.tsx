import "./dashboard.css";
import { ShopSelector } from "@/components/ShopSelector";
import { DashboardSummary } from "@/components/DashboardSummary";
import { SummarySparkline } from "@/components/SummarySparkline";
import { useState, useEffect, useRef } from "react";
import { useReduxAuth } from "@/hooks/useReduxAuth";
import { Link, useLocation } from "wouter";
import { useQuery as useConvexQuery } from "convex/react";
import { LiveIndicator, readLivePaused } from "@/components/ui/live-indicator";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../../../convex/_generated/api";
import { useAppSelector } from "@/store";
import { NewsletterCard } from "@/components/ui/newsletter-card";
import { UpcomingBirthdaysCard } from "@/components/ui/upcoming-birthdays-card";
import { ComingUpCard, ScheduledEmailsCard } from "@/components/ui/agenda-card";
import { NewsletterStatsCard } from "@/components/ui/newsletter-stats-card";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSetBreadcrumbs } from "@/contexts/PageTitleContext";
import {
  DndContext,
  DragOverlay,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  defaultDropAnimationSideEffects,
  type DragEndEvent,
  type DragStartEvent,
  type DropAnimation,
} from "@dnd-kit/core";
import {
  SortableContext,
  rectSortingStrategy,
  useSortable,
  arrayMove,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowUpRight,
  LayoutDashboard,
  Activity,
  Sparkles,
  Mail,
  Users,
  Newspaper,
  CalendarPlus,
  TrendingUp,
  TrendingDown,
  CalendarCheck,
  Plus,
  CheckCircle2,
  ChevronDown,
  Send,
  UserPlus,
  GripVertical,
  Settings2,
  Check,
  RotateCcw,
  Eye,
  RefreshCw,
  Megaphone,
  ClipboardList,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useDashboardHighlights } from "@/hooks/useStats";
import { useDashboardLayout } from "@/hooks/useDashboardLayout";
import {
  arrangeCards, availableCards, cardSpan, defaultCards, parseCards, visibleCards,
  MAX_COL_SPAN, MIN_COL_SPAN, type CardId, type DashboardCards,
} from "@/lib/dashboardLayout";
import { prefetchOn } from "@/lib/routePrefetch";
import { useTenantPlan } from "@/hooks/useTenantPlan";
import { useRefreshCooldown } from "@/hooks/useRefreshCooldown";
import { Skeleton } from "@/components/ui/skeleton";
import { AddContactDialog } from "@/components/AddContactDialog";
import { EditorPickerModal } from "@/components/EditorPickerModal";
import { NewFormDialog } from "@/components/form-builder/new-form-dialog";
import { usePermissions } from "@/hooks/usePermissions";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";

const CARD_ORDER_KEY = "dashboard.cardOrder";
const CARD_SIZES_KEY = "dashboard.cardSizes";
const CARD_VISIBILITY_KEY = "dashboard.cardVisibility";
const GRID_GAP_PX = 20; // .db-line gap

const CARD_LABELS: Record<CardId, string> = {
  mainSlot: "dashboard.home.recent",
  comingUp: "dashboard.comingUp.title",
  scheduledEmails: "dashboard.comingUp.scheduledEmails",
  birthdays: "dashboard.comingUp.birthdays",
};

function readCards(): DashboardCards {
  const read = (key: string) => JSON.parse(window.localStorage.getItem(key) ?? "null");
  try {
    return parseCards({
      cardOrder: read(CARD_ORDER_KEY),
      cardSizes: read(CARD_SIZES_KEY),
      cardVisibility: read(CARD_VISIBILITY_KEY),
    });
  } catch {
    return defaultCards();
  }
}

function SortableCard({
  id,
  colSpan,
  gridRef,
  onResize,
  editMode,
  children,
}: {
  id: CardId;
  colSpan: number;
  gridRef: React.RefObject<HTMLDivElement | null>;
  onResize: (id: CardId, nextSpan: number) => void;
  editMode: boolean;
  children: React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled: !editMode,
  });
  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    opacity: isDragging ? 0 : 1,
  };

  const onResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!editMode) return;
    e.preventDefault();
    e.stopPropagation();
    const grid = gridRef.current;
    if (!grid) return;
    const gridWidth = grid.getBoundingClientRect().width;
    const step = (gridWidth + GRID_GAP_PX) / 12;
    if (!Number.isFinite(step) || step <= 0) return;
    const startX = e.clientX;
    const startSpan = colSpan;
    // Resizing can move the card to another row, which replaces this handle.
    const onMove = (ev: PointerEvent) => {
      const deltaCols = Math.round((ev.clientX - startX) / step);
      onResize(id, Math.max(MIN_COL_SPAN, Math.min(MAX_COL_SPAN, startSpan + deltaCols)));
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`db-slot relative group ${
        editMode ? "outline-dashed outline-2 outline-offset-4 outline-primary/40" : ""
      }`}
    >
      {editMode && (
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label="Drag to reorder card"
          title="Drag to reorder"
          className="absolute -top-2 -left-2 z-20 w-7 h-7 rounded-full bg-background border border-border shadow-sm flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-grab active:cursor-grabbing touch-none"
          data-testid={`dashboard-drag-handle-${id}`}
        >
          <GripVertical className="w-3.5 h-3.5" strokeWidth={2} />
        </button>
      )}
      {children}
      {editMode && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize card"
          aria-valuenow={colSpan}
          aria-valuemin={MIN_COL_SPAN}
          aria-valuemax={MAX_COL_SPAN}
          onPointerDown={onResizePointerDown}
          className="hidden lg:block absolute top-3 bottom-3 -right-1 w-1.5 rounded-full bg-primary/60 hover:bg-primary transition-colors cursor-col-resize z-20 touch-none"
          data-testid={`dashboard-resize-handle-${id}`}
        />
      )}
    </div>
  );
}

const spanStyle = (span: number) => ({ ["--columns" as string]: span });

const DROP_ANIMATION: DropAnimation = {
  duration: 220,
  easing: "cubic-bezier(0.2, 0, 0, 1)",
  sideEffects: defaultDropAnimationSideEffects({
    styles: { active: { opacity: "0.4" } },
  }),
};

function getFormattedDate(locale: string = "en-US"): string {
  return new Date().toLocaleDateString(locale, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const { user, isLoading } = useReduxAuth();
  const { isLight, hasAppointments, isLoading: planLoading } = useTenantPlan();
  const features = { newsletters: !isLight, appointments: hasAppointments };
  const cardIds = availableCards(features);
  const { t, i18n } = useTranslation();
  const hour = new Date().getHours();
  const greeting =
    hour < 12
      ? t("dashboard.greeting.morning")
      : hour < 17
        ? t("dashboard.greeting.afternoon")
        : t("dashboard.greeting.evening");
  const { data: highlights, isLoading: highlightsLoading } = useDashboardHighlights();
  const [showCheckoutSuccess, setShowCheckoutSuccess] = useState(false);
  const [showEditorPicker, setShowEditorPicker] = useState(false);
  const [showPromotionPicker, setShowPromotionPicker] = useState(false);
  const [newFormOpen, setNewFormOpen] = useState(false);
  const { hasPermission } = usePermissions();
  const [addContactOpen, setAddContactOpen] = useState(false);
  const [livePaused, setLivePaused] = useState(readLivePaused);

  // Follow the pause toggle when it changes in another tab.
  useEffect(() => {
    const sync = () => setLivePaused(readLivePaused());
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  const tenantId = (user as any)?.tenantId as string | undefined;
  const selectedShopId = useAppSelector((state) => state.shop.selectedShopId);
  const activeNewsletters = useConvexQuery(
    api.newsletterListItems.listByTenant,
    tenantId
      ? {
          tenantId,
          shopId: selectedShopId ?? undefined,
          archived: false,
          emailType: "newsletter",
        }
      : "skip",
  );
  // Stale-while-revalidate: keep the last resolved value during shop changes
  // so the dashboard doesn't flash back to the "empty" layout while Convex
  // re-queries for the newly selected shop.
  const lastActiveRef = useRef<typeof activeNewsletters>(undefined);
  useEffect(() => {
    if (activeNewsletters !== undefined) {
      lastActiveRef.current = activeNewsletters;
    }
  }, [activeNewsletters]);
  const effectiveActive = activeNewsletters ?? lastActiveRef.current;
  const activeNewslettersResolved = effectiveActive !== undefined;
  const hasActiveNewsletter = !!effectiveActive && effectiveActive.length > 0;

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get("checkout_success") === "true") {
      setShowCheckoutSuccess(true);
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  const [cards, setCards] = useState<DashboardCards>(readCards);
  const [activeCardId, setActiveCardId] = useState<CardId | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  const { refresh: handleRefresh, coolingDown, cooldownTitle } = useRefreshCooldown("dashboard", async () => {
    setIsRefreshing(true);
    try {
      await queryClient.refetchQueries({ type: "active" });
    } finally {
      setIsRefreshing(false);
    }
  });

  const { layout: serverLayout, isFetched: layoutFetched, saveLayout, showMascot } = useDashboardLayout();

  // One-time hydration from server into local state (server is source of truth across browsers).
  // The ref holds the last saved layout, to skip the PATCH when "Done" changes nothing.
  const savedCardsRef = useRef<string | null>(null);
  useEffect(() => {
    if (!layoutFetched || savedCardsRef.current !== null) return;
    // A user may have changed only the mascot and still have local card settings.
    const hasSavedCards = serverLayout?.cardOrder || serverLayout?.cardSizes || serverLayout?.cardVisibility;
    const saved = hasSavedCards ? parseCards(serverLayout) : cards;
    savedCardsRef.current = JSON.stringify(saved);
    if (hasSavedCards) setCards(saved);
  }, [layoutFetched, serverLayout, cards]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CARD_ORDER_KEY, JSON.stringify(cards.order));
      window.localStorage.setItem(CARD_SIZES_KEY, JSON.stringify(cards.sizes));
      window.localStorage.setItem(CARD_VISIBILITY_KEY, JSON.stringify(cards.visibility));
    } catch {
      /* ignore storage errors (private mode, quota) */
    }
  }, [cards]);

  const handleCardResize = (id: CardId, size: number) => {
    setCards((curr) => ({ ...curr, sizes: { ...curr.sizes, [id]: size } }));
  };

  const handleToggleCardVisibility = (id: CardId) => {
    setCards((curr) => ({ ...curr, visibility: { ...curr.visibility, [id]: !(curr.visibility[id] ?? true) } }));
  };

  const handleResetLayout = () => setCards(defaultCards());

  const handleToggleEditMode = () => {
    const next = JSON.stringify(cards);
    if (editMode && savedCardsRef.current !== next) {
      saveLayout({ cardOrder: cards.order, cardSizes: cards.sizes, cardVisibility: cards.visibility });
      savedCardsRef.current = next;
    }
    setEditMode((v) => !v);
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragStart = (event: DragStartEvent) => {
    setActiveCardId(event.active.id as CardId);
  };

  const handleDragCancel = () => setActiveCardId(null);

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveCardId(null);
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setCards((curr) => {
      const oldIdx = curr.order.indexOf(active.id as CardId);
      const newIdx = curr.order.indexOf(over.id as CardId);
      if (oldIdx < 0 || newIdx < 0) return curr;
      return { ...curr, order: arrayMove(curr.order, oldIdx, newIdx) };
    });
  };

  useSetBreadcrumbs([{ label: t("sidebar.dashboard", "Dashboard"), icon: LayoutDashboard }]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
            <Sparkles className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 text-primary animate-pulse" />
          </div>
          <p className="text-sm text-muted-foreground animate-pulse">{t("dashboard.loading")}</p>
        </div>
      </div>
    );
  }

  if (!user) {
    setLocation("/auth");
    return null;
  }

  const firstName = user.name?.split(" ")[0] || user.email?.split("@")[0] || "there";

  const statCards = [
    {
      label: t("dashboard.highlights.contacts"),
      icon: Users,
      metric: highlights?.totalContacts,
      caption: t("dashboard.home.total"),
      href: "/contacts",
    },
    {
      label: t("dashboard.highlights.emailsSent"),
      icon: Mail,
      metric: highlights?.emailsSentThisMonth,
      caption: t("dashboard.home.thisMonth"),
      // Light does not include analytics.
      href: isLight ? undefined : "/analytics",
    },
    ...(isLight ? [] : [
      {
        label: t("dashboard.highlights.newsletters"),
        icon: Newspaper,
        metric: highlights?.newslettersSent,
        caption: t("dashboard.home.thisMonth"),
        href: "/newsletter",
      },
    ]),
    ...(hasAppointments ? [
      {
        label: t("dashboard.highlights.appointments"),
        icon: CalendarCheck,
        metric: highlights?.upcomingAppointments,
        caption: t("dashboard.home.upcoming"),
        href: "/appointments",
      },
    ] : []),
  ];

  const quickActions: Array<{
    label: string;
    icon: React.ElementType;
    onClick: () => void;
    live?: boolean;
  }> = [
    ...(isLight ? [] : [{
      label: t("dashboard.quickActions.sendEmail"),
      icon: Send,
      onClick: () => setLocation("/email-compose"),
    }]),
    ...(hasAppointments ? [{
      label: t("dashboard.quickActions.bookAppointment"),
      icon: CalendarPlus,
      onClick: () => setLocation("/appointments"),
    }] : []),
    ...(isLight ? [] : [{
      label: t("dashboard.home.live"),
      icon: Activity,
      onClick: () => setLocation("/live-activity"),
      live: true,
    }]),
  ];

  const visibleIds = visibleCards(cards, features);
  const rows = arrangeCards(visibleIds, (id) => cardSpan(id, cards.sizes, features));
  // Beside a side column the stats top the wide one, so the side column starts level with them.
  const statsInColumn = rows[0].length > 1 && rows[0][0].span >= 7;

  const renderCard = (id: CardId) => {
    switch (id) {
      case "mainSlot":
        return hasActiveNewsletter && tenantId ? <NewsletterStatsCard /> : <NewsletterCard />;
      case "comingUp":
        return <ComingUpCard />;
      case "scheduledEmails":
        return <ScheduledEmailsCard />;
      case "birthdays":
        return <UpcomingBirthdaysCard />;
    }
  };

  const stats = (
    <div className="db-stats">
      <div className="nl-summary" style={{ ["--stats" as string]: statCards.length }}>
        {statCards.map(({ label, icon: Icon, metric, caption, href }, index) => {
          const change = metric?.change;
          return (
            <section key={label} data-testid={`stat-card-${index}`}>
              <h3>
                <span>
                  <Icon size={19} />
                </span>
                {label}
                {href && (
                  <Link
                    href={href}
                    className="db-stat-link"
                    aria-label={label}
                    title={change != null ? t("dashboard.home.comparison") : undefined}
                    {...prefetchOn(href)}
                  >
                    <ArrowUpRight size={16} aria-hidden />
                  </Link>
                )}
              </h3>
              <div className="nl-figure">
                {highlightsLoading || isRefreshing ? (
                  <Skeleton className="h-9 w-24 my-2 rounded-full" />
                ) : (
                  <>
                    <strong>{metric?.value.toLocaleString(i18n.language) ?? "—"}</strong>
                    <SummarySparkline values={metric?.sparkline ?? []} />
                  </>
                )}
              </div>
              <div>
                {change != null && !isRefreshing && (
                  <b title={t("dashboard.home.comparison")}>
                    {change < 0 ? <TrendingDown size={14} /> : change > 0 ? <TrendingUp size={14} /> : null}
                    {(change / 100).toLocaleString(i18n.language, {
                      style: "percent",
                      maximumFractionDigits: 1,
                      signDisplay: "exceptZero",
                    })}
                  </b>
                )}
                {caption}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      <div className="nl-width nl-page db-page">
        {/* Checkout Success Notification */}
        {showCheckoutSuccess && (
          <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/40 rounded-2xl p-4 flex items-center gap-3 animate-in slide-in-from-top-2 duration-300">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center flex-shrink-0">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                Payment Successful!
              </h3>
              <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-0.5">
                Your subscription has been activated. You're all set to start using the platform.
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowCheckoutSuccess(false)}
              className="text-emerald-600 hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-200 rounded-xl"
            >
              ×
            </Button>
          </div>
        )}

        <div className="db-welcome">
          <div className="db-greeting">
            <div className="nl-subtitle">
              {getFormattedDate(i18n.language)}
              <ShopSelector />
            </div>
            <h1 data-testid="text-dashboard-title">
              {greeting}, {firstName}
            </h1>
            <p className="sr-only" data-testid="text-dashboard-welcome">
              {t("dashboard.welcomeMessage")}
            </p>
          </div>
          {showMascot && (
            <DashboardSummary
              appointments={hasAppointments}
              scope={`${user.id}:${selectedShopId ?? "all"}`}
            />
          )}
          <div className="nl-actions" role="group" aria-label={t("dashboard.quickActionsTitle")}>
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger
                className="nl-btn nl-primary"
                data-testid="menu-quick-add"
              >
                <Plus size={17} strokeWidth={2.5} aria-hidden />
                {t("common.create")}
                <ChevronDown size={14} aria-hidden />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" sideOffset={8} className="db-add-menu">
                {!isLight && (
                  <DropdownMenuItem
                    onSelect={() => setShowEditorPicker(true)}
                    data-testid="menu-quick-newsletter"
                  >
                    <Mail aria-hidden />
                    {t("dashboard.quickActions.newNewsletter")}
                  </DropdownMenuItem>
                )}
                {!isLight && (
                  <DropdownMenuItem
                    onSelect={() => setShowPromotionPicker(true)}
                    data-testid="menu-quick-promotion"
                  >
                    <Megaphone aria-hidden />
                    {t("dashboard.quickActions.newPromotion")}
                  </DropdownMenuItem>
                )}
                {!isLight && hasPermission("forms.create") && (
                  <DropdownMenuItem
                    onSelect={() => setNewFormOpen(true)}
                    data-testid="menu-quick-form"
                  >
                    <ClipboardList aria-hidden />
                    {t("dashboard.quickActions.newForm")}
                  </DropdownMenuItem>
                )}
                {!isLight && <DropdownMenuSeparator />}
                <DropdownMenuItem
                  onSelect={() => setAddContactOpen(true)}
                  data-testid="menu-quick-contact"
                >
                  <UserPlus aria-hidden />
                  {t("dashboard.quickActions.addContact")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            {quickActions.map(({ label, icon: Icon, onClick, live }) => (
              <button
                key={label}
                onClick={onClick}
                className="nl-btn"
                data-testid={`menu-quick-${label.toLowerCase().replace(/\s+/g, "-")}`}
                title={live && livePaused ? t("dashboard.home.paused") : undefined}
              >
                <Icon size={15} aria-hidden />
                {label}
                {live && <LiveIndicator paused={livePaused} size={10} />}
                {live && livePaused && <span className="sr-only">({t("dashboard.home.paused")})</span>}
              </button>
            ))}
            <div className="db-tools">
              {editMode && (
                <Popover>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      aria-label="Show or hide dashboard cards"
                      title="Show or hide cards"
                      className="nl-btn"
                      data-testid="dashboard-cards-visibility"
                    >
                      <Eye className="w-4 h-4" />
                      {t("dashboard.home.cards")}
                    </button>
                  </PopoverTrigger>
                  <PopoverContent align="end" className="db-menu w-64 rounded-3xl p-3">
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold text-muted-foreground/70 uppercase tracking-[0.12em] px-2 pb-1">
                        {t("dashboard.home.visible")}
                      </p>
                      {cardIds.map((id) => {
                        const visible = cards.visibility[id] ?? true;
                        const visibleCount = visibleCards(cards, features).length;
                        const disableOff = visible && visibleCount <= 1;
                        return (
                          <label
                            key={id}
                            className="flex items-center justify-between gap-3 px-2 py-1.5 rounded-md hover:bg-muted/40 cursor-pointer"
                          >
                            <span className="text-sm text-foreground truncate">{t(CARD_LABELS[id])}</span>
                            <Switch
                              checked={visible}
                              disabled={disableOff}
                              onCheckedChange={() => handleToggleCardVisibility(id)}
                              aria-label={`Show ${t(CARD_LABELS[id])}`}
                              data-testid={`dashboard-card-visibility-${id}`}
                            />
                          </label>
                        );
                      })}
                    </div>
                  </PopoverContent>
                </Popover>
              )}
              {editMode && (
                <button
                  type="button"
                  onClick={handleResetLayout}
                  aria-label="Reset dashboard layout to defaults"
                  title="Reset layout to defaults"
                  className="nl-btn"
                  data-testid="dashboard-reset-layout"
                >
                  <RotateCcw className="w-4 h-4" />
                  {t("dashboard.home.reset")}
                </button>
              )}
              <button
                type="button"
                onClick={handleRefresh}
                disabled={isRefreshing || coolingDown}
                aria-label={t("dashboard.home.refresh")}
                title={cooldownTitle ?? t("dashboard.home.refresh")}
                className="nl-btn db-square"
                data-testid="dashboard-refresh"
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`} />
              </button>
              <button
                type="button"
                onClick={handleToggleEditMode}
                aria-pressed={editMode}
                aria-label={editMode ? "Save layout and exit edit mode" : t("dashboard.home.edit")}
                title={editMode ? "Save and exit edit mode" : t("dashboard.home.edit")}
                className={editMode ? "nl-btn nl-primary" : "nl-btn db-square"}
                data-testid="dashboard-edit-layout-toggle"
              >
                {editMode ? <Check className="w-4 h-4" /> : <Settings2 className="w-4 h-4" />}
                {editMode && t("dashboard.home.done")}
              </button>
            </div>
          </div>
        </div>

        {/* Reorderable Bento Grid */}
        {planLoading || isRefreshing || (features.newsletters && !activeNewslettersResolved) ? (
          <div className="db-line">
            <div className="db-col" style={spanStyle(8)}>
              {stats}
              <Skeleton className="h-[420px] rounded-[28px]" />
            </div>
            <div className="db-col" style={spanStyle(4)}>
              <Skeleton className="h-full min-h-[320px] rounded-[28px]" />
            </div>
          </div>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onDragCancel={handleDragCancel}
          >
            <SortableContext items={visibleIds} strategy={rectSortingStrategy}>
              <div ref={gridRef} className="db-lines">
                {!statsInColumn && stats}
                {rows.map((row, rowIndex) => (
                  <div key={row[0].ids[0]} className="db-line">
                    {row.map((column, columnIndex) => (
                      <div key={column.ids[0]} className="db-col" style={spanStyle(column.span)}>
                        {statsInColumn && rowIndex === 0 && columnIndex === 0 && stats}
                        {column.ids.map((id) => (
                          <SortableCard
                            key={id}
                            id={id}
                            colSpan={column.span}
                            gridRef={gridRef}
                            onResize={handleCardResize}
                            editMode={editMode}
                          >
                            {renderCard(id)}
                          </SortableCard>
                        ))}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </SortableContext>
            <DragOverlay dropAnimation={DROP_ANIMATION}>
              {activeCardId ? (
                <div className="db-slot shadow-2xl cursor-grabbing h-full">{renderCard(activeCardId)}</div>
              ) : null}
            </DragOverlay>
          </DndContext>
        )}
      </div>
      <EditorPickerModal open={showEditorPicker} onOpenChange={setShowEditorPicker} />
      <EditorPickerModal
        createBasePath="/promotion-campaigns/create"
        open={showPromotionPicker}
        onOpenChange={setShowPromotionPicker}
      />
      <NewFormDialog open={newFormOpen} onOpenChange={setNewFormOpen} />
      <AddContactDialog
        open={addContactOpen}
        onOpenChange={setAddContactOpen}
        onCreated={(contactId) => setLocation(`/contacts/view/${contactId}`)}
      />
    </>
  );
}
