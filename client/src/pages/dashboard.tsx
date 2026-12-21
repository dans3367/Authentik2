import "./dashboard.css";
import { ShopSelector } from "@/components/ShopSelector";
import { SummarySparkline } from "@/components/SummarySparkline";
import { useState, useEffect, useRef } from "react";
import { useReduxAuth } from "@/hooks/useReduxAuth";
import { useLocation } from "wouter";
import { useQuery as useConvexQuery } from "convex/react";
import { LiveIndicator, readLivePaused } from "@/components/ui/live-indicator";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../../../convex/_generated/api";
import { useAppSelector } from "@/store";
import { NewsletterCard } from "@/components/ui/newsletter-card";
import { UpcomingBirthdaysCard } from "@/components/ui/upcoming-birthdays-card";
import { UpcomingAppointmentsCard } from "@/components/ui/upcoming-appointments-card";
import { UpcomingScheduledEmailsCard } from "@/components/ui/upcoming-scheduled-emails-card";
import { NewsletterStatsCard } from "@/components/ui/newsletter-stats-card";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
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
  LayoutDashboard,
  Activity,
  Sparkle,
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
  Send,
  UserPlus,
  GripVertical,
  Settings2,
  Check,
  RotateCcw,
  Eye,
  RefreshCw,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useDashboardHighlights } from "@/hooks/useStats";
import { useDashboardLayout } from "@/hooks/useDashboardLayout";
import { useTenantPlan } from "@/hooks/useTenantPlan";
import { Skeleton } from "@/components/ui/skeleton";
import { AddContactDialog } from "@/components/AddContactDialog";
import { EditorPickerModal } from "@/components/EditorPickerModal";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";

const CARD_ORDER_KEY = "dashboard.cardOrder";
const CARD_SIZES_KEY = "dashboard.cardSizes";
const CARD_VISIBILITY_KEY = "dashboard.cardVisibility";
const GRID_GAP_PX = 16; // tailwind gap-4
const MIN_COL_SPAN = 3;
const MAX_COL_SPAN = 12;

const DEFAULT_CARD_ORDER = ["mainSlot", "scheduledEmails", "appointments", "birthdays"] as const;
type CardId = (typeof DEFAULT_CARD_ORDER)[number];

// The Light plan has no newsletters or appointments
const NOT_IN_LIGHT: CardId[] = ["mainSlot", "appointments"];

const DEFAULT_CARD_SIZES: Record<CardId, number> = {
  mainSlot: 12,
  scheduledEmails: 6,
  appointments: 6,
  birthdays: 12,
};

const DEFAULT_CARD_VISIBILITY: Record<CardId, boolean> = {
  mainSlot: true,
  scheduledEmails: true,
  appointments: true,
  birthdays: true,
};

const CARD_LABELS: Record<CardId, string> = {
  mainSlot: "Newsletter stats",
  scheduledEmails: "Scheduled emails",
  appointments: "Upcoming appointments",
  birthdays: "Upcoming birthdays",
};

function readCardOrder(): CardId[] {
  if (typeof window === "undefined") return [...DEFAULT_CARD_ORDER];
  try {
    const raw = window.localStorage.getItem(CARD_ORDER_KEY);
    if (!raw) return [...DEFAULT_CARD_ORDER];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [...DEFAULT_CARD_ORDER];
    const valid = parsed.filter(
      (id): id is CardId => typeof id === "string" && (DEFAULT_CARD_ORDER as readonly string[]).includes(id),
    );
    const missing = DEFAULT_CARD_ORDER.filter((id) => !valid.includes(id));
    return [...valid, ...missing];
  } catch {
    return [...DEFAULT_CARD_ORDER];
  }
}

function restoreCardSizes(saved: Record<string, unknown>, defaults = DEFAULT_CARD_SIZES) {
  // Upgrade the old default grid while preserving manually resized cards.
  if (
    saved.liveStats === 4 &&
    saved.mainSlot === 8 &&
    saved.scheduledEmails === 6 &&
    saved.appointments === 6 &&
    saved.birthdays === 7
  ) {
    return { ...DEFAULT_CARD_SIZES };
  }
  const sizes = { ...defaults };
  for (const id of DEFAULT_CARD_ORDER) {
    const val = saved[id];
    if (typeof val === "number" && Number.isFinite(val)) {
      sizes[id] = Math.max(MIN_COL_SPAN, Math.min(MAX_COL_SPAN, Math.round(val)));
    }
  }
  return sizes;
}

function readCardSizes(): Record<CardId, number> {
  if (typeof window === "undefined") return { ...DEFAULT_CARD_SIZES };
  try {
    const raw = window.localStorage.getItem(CARD_SIZES_KEY);
    if (!raw) return { ...DEFAULT_CARD_SIZES };
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return { ...DEFAULT_CARD_SIZES };
    return restoreCardSizes(parsed as Record<string, unknown>);
  } catch {
    return { ...DEFAULT_CARD_SIZES };
  }
}

function restoreCardVisibility(saved: Record<string, unknown>, defaults = DEFAULT_CARD_VISIBILITY) {
  const visibility = { ...defaults };
  for (const id of DEFAULT_CARD_ORDER) {
    const val = saved[id];
    if (typeof val === "boolean") visibility[id] = val;
  }
  // Live activity may have been the only visible card.
  if (!Object.values(visibility).some(Boolean)) visibility.mainSlot = true;
  return visibility;
}

function readCardVisibility(): Record<CardId, boolean> {
  if (typeof window === "undefined") return { ...DEFAULT_CARD_VISIBILITY };
  try {
    const raw = window.localStorage.getItem(CARD_VISIBILITY_KEY);
    if (!raw) return { ...DEFAULT_CARD_VISIBILITY };
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return { ...DEFAULT_CARD_VISIBILITY };
    return restoreCardVisibility(parsed as Record<string, unknown>);
  } catch {
    return { ...DEFAULT_CARD_VISIBILITY };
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
    ["--columns" as string]: colSpan,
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
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    const onMove = (ev: PointerEvent) => {
      const deltaCols = Math.round((ev.clientX - startX) / step);
      const next = Math.max(MIN_COL_SPAN, Math.min(MAX_COL_SPAN, startSpan + deltaCols));
      onResize(id, next);
    };
    const onUp = (ev: PointerEvent) => {
      try {
        handle.releasePointerCapture(ev.pointerId);
      } catch {
        /* ignore */
      }
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", onUp);
      handle.removeEventListener("pointercancel", onUp);
    };
    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("pointerup", onUp);
    handle.addEventListener("pointercancel", onUp);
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
  const { isLight } = useTenantPlan();
  const cardIds = DEFAULT_CARD_ORDER.filter((id) => !isLight || !NOT_IN_LIGHT.includes(id));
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

  const [cardOrder, setCardOrder] = useState<CardId[]>(readCardOrder);
  const [cardSizes, setCardSizes] = useState<Record<CardId, number>>(readCardSizes);
  const [cardVisibility, setCardVisibility] = useState<Record<CardId, boolean>>(readCardVisibility);
  const [activeCardId, setActiveCardId] = useState<CardId | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  const handleRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await queryClient.refetchQueries({ type: "active" });
    } finally {
      setIsRefreshing(false);
    }
  };

  const { layout: serverLayout, isFetched: layoutFetched, saveLayout } = useDashboardLayout();

  // One-time hydration from server into local state (server is source of truth across browsers).
  const hydratedFromServerRef = useRef(false);
  useEffect(() => {
    if (!layoutFetched || hydratedFromServerRef.current) return;
    hydratedFromServerRef.current = true;
    if (!serverLayout) return;

    if (Array.isArray(serverLayout.cardOrder) && serverLayout.cardOrder.length > 0) {
      const valid = serverLayout.cardOrder.filter(
        (id): id is CardId =>
          typeof id === "string" && (DEFAULT_CARD_ORDER as readonly string[]).includes(id),
      );
      const missing = DEFAULT_CARD_ORDER.filter((id) => !valid.includes(id));
      setCardOrder([...valid, ...missing]);
    }

    const { cardSizes, cardVisibility } = serverLayout;
    if (cardSizes && typeof cardSizes === "object") {
      setCardSizes((curr) => restoreCardSizes(cardSizes, curr));
    }

    if (cardVisibility && typeof cardVisibility === "object") {
      setCardVisibility((curr) => restoreCardVisibility(cardVisibility, curr));
    }
  }, [layoutFetched, serverLayout]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CARD_ORDER_KEY, JSON.stringify(cardOrder));
    } catch {
      /* ignore storage errors (private mode, quota) */
    }
  }, [cardOrder]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CARD_SIZES_KEY, JSON.stringify(cardSizes));
    } catch {
      /* ignore storage errors (private mode, quota) */
    }
  }, [cardSizes]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CARD_VISIBILITY_KEY, JSON.stringify(cardVisibility));
    } catch {
      /* ignore storage errors (private mode, quota) */
    }
  }, [cardVisibility]);

  // Baseline of the last layout we saved to the server. Used on "Done" to skip
  // the PATCH when nothing actually changed during the edit session.
  const savedLayoutRef = useRef<{
    cardOrder: CardId[];
    cardSizes: Record<CardId, number>;
    cardVisibility: Record<CardId, boolean>;
  } | null>(null);

  useEffect(() => {
    if (!hydratedFromServerRef.current || savedLayoutRef.current) return;
    savedLayoutRef.current = {
      cardOrder: [...cardOrder],
      cardSizes: { ...cardSizes },
      cardVisibility: { ...cardVisibility },
    };
  }, [cardOrder, cardSizes, cardVisibility]);

  const handleCardResize = (id: CardId, nextSpan: number) => {
    setCardSizes((curr) => (curr[id] === nextSpan ? curr : { ...curr, [id]: nextSpan }));
  };

  const handleToggleCardVisibility = (id: CardId) => {
    setCardVisibility((curr) => ({ ...curr, [id]: !curr[id] }));
  };

  const handleResetLayout = () => {
    setCardOrder([...DEFAULT_CARD_ORDER]);
    setCardSizes({ ...DEFAULT_CARD_SIZES });
    setCardVisibility({ ...DEFAULT_CARD_VISIBILITY });
  };

  const handleToggleEditMode = () => {
    if (editMode) {
      const saved = savedLayoutRef.current;
      const orderChanged =
        !saved ||
        saved.cardOrder.length !== cardOrder.length ||
        saved.cardOrder.some((id, i) => id !== cardOrder[i]);
      const sizesChanged = !saved || DEFAULT_CARD_ORDER.some((id) => saved.cardSizes[id] !== cardSizes[id]);
      const visibilityChanged =
        !saved || DEFAULT_CARD_ORDER.some((id) => saved.cardVisibility[id] !== cardVisibility[id]);
      if (orderChanged || sizesChanged || visibilityChanged) {
        saveLayout({ cardOrder, cardSizes, cardVisibility });
        savedLayoutRef.current = {
          cardOrder: [...cardOrder],
          cardSizes: { ...cardSizes },
          cardVisibility: { ...cardVisibility },
        };
      }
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
    setCardOrder((curr) => {
      const oldIdx = curr.indexOf(active.id as CardId);
      const newIdx = curr.indexOf(over.id as CardId);
      if (oldIdx < 0 || newIdx < 0) return curr;
      return arrayMove(curr, oldIdx, newIdx);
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
    },
    {
      label: t("dashboard.highlights.emailsSent"),
      icon: Mail,
      metric: highlights?.emailsSentThisMonth,
      caption: t("dashboard.home.thisMonth"),
    },
    ...(isLight ? [] : [
      {
        label: t("dashboard.highlights.newsletters"),
        icon: Newspaper,
        metric: highlights?.newslettersSent,
        caption: t("dashboard.home.thisMonth"),
      },
      {
        label: t("dashboard.highlights.appointments"),
        icon: CalendarCheck,
        metric: highlights?.upcomingAppointments,
        caption: t("dashboard.home.upcoming"),
      },
    ]),
  ];

  const quickActions: Array<{
    label: string;
    icon: React.ElementType;
    onClick: () => void;
    live?: boolean;
  }> = [
    {
      label: t("dashboard.quickActions.sendEmail"),
      icon: Send,
      onClick: () => setLocation("/email-compose"),
    },
    {
      label: t("dashboard.quickActions.bookAppointment"),
      icon: CalendarPlus,
      onClick: () => setLocation("/appointments"),
    },
    {
      label: t("dashboard.home.live"),
      icon: Activity,
      onClick: () => setLocation("/live-activity"),
      live: true,
    },
  ];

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

        <div className="db-hero db-welcome">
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
          <div className="db-zippy" aria-hidden="true">
            <img src="/images/zippy.webp" alt="" width="720" height="720" />
            <Sparkle fill="currentColor" strokeWidth={0} />
            <Sparkle fill="currentColor" strokeWidth={0} />
          </div>
          <div className="nl-actions" role="group" aria-label={t("dashboard.quickActionsTitle")}>
            {!isLight && quickActions.map(({ label, icon: Icon, onClick, live }) => (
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
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger
                className="nl-round db-add"
                aria-label={t("common.add")}
                title={t("common.add")}
                data-testid="menu-quick-add"
              >
                <Plus size={20} strokeWidth={2.5} aria-hidden />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={8} className="db-add-menu">
                {!isLight && (
                  <DropdownMenuItem
                    onSelect={() => setShowEditorPicker(true)}
                    data-testid="menu-quick-newsletter"
                  >
                    <Mail aria-hidden />
                    {t("dashboard.quickActions.newNewsletter")}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  onSelect={() => setAddContactOpen(true)}
                  data-testid="menu-quick-contact"
                >
                  <UserPlus aria-hidden />
                  {t("dashboard.quickActions.addContact")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div className="nl-summary">
          {statCards.map(({ label, icon: Icon, metric, caption }, index) => {
            const change = metric?.change;
            return (
              <section key={label} data-testid={`stat-card-${index}`}>
                <h3>
                  <span>
                    <Icon size={19} />
                  </span>
                  {label}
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

        <div className="db-toolbar">
          <h2>{t("dashboard.home.overview")}</h2>
          <div className="nl-actions">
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
                      const visible = cardVisibility[id] ?? true;
                      const visibleCount = cardIds.filter(
                        (cid) => cardVisibility[cid] ?? true,
                      ).length;
                      const disableOff = visible && visibleCount <= 1;
                      return (
                        <label
                          key={id}
                          className="flex items-center justify-between gap-3 px-2 py-1.5 rounded-md hover:bg-muted/40 cursor-pointer"
                        >
                          <span className="text-sm text-foreground truncate">{CARD_LABELS[id]}</span>
                          <Switch
                            checked={visible}
                            disabled={disableOff}
                            onCheckedChange={() => handleToggleCardVisibility(id)}
                            aria-label={`Show ${CARD_LABELS[id]}`}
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
              disabled={isRefreshing}
              aria-label={t("dashboard.home.refresh")}
              title={t("dashboard.home.refresh")}
              className="nl-btn db-refresh"
              data-testid="dashboard-refresh"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={handleToggleEditMode}
              aria-pressed={editMode}
              aria-label={editMode ? "Save layout and exit edit mode" : "Edit dashboard layout"}
              title={editMode ? "Save and exit edit mode" : "Edit dashboard layout"}
              className="nl-btn"
              data-testid="dashboard-edit-layout-toggle"
            >
              {editMode ? <Check className="w-4 h-4" /> : <Settings2 className="w-4 h-4" />}
              {editMode ? t("dashboard.home.done") : t("dashboard.home.edit")}
            </button>
          </div>
        </div>

        {/* Reorderable Bento Grid */}
        {activeNewslettersResolved && !isRefreshing ? (
          (() => {
            const cardRegistry: Record<CardId, { render: () => React.ReactNode }> = {
              mainSlot: {
                render: () =>
                  hasActiveNewsletter && tenantId ? <NewsletterStatsCard /> : <NewsletterCard />,
              },
              scheduledEmails: { render: () => <UpcomingScheduledEmailsCard /> },
              appointments: { render: () => <UpcomingAppointmentsCard /> },
              birthdays: { render: () => <UpcomingBirthdaysCard /> },
            };
            const visibleCardOrder = cardOrder.filter((id) => cardIds.includes(id) && (cardVisibility[id] ?? true));
            return (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
                onDragCancel={handleDragCancel}
              >
                <SortableContext items={visibleCardOrder} strategy={rectSortingStrategy}>
                  <div ref={gridRef} className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    {visibleCardOrder.map((id) => (
                      <SortableCard
                        key={id}
                        id={id}
                        colSpan={cardSizes[id] ?? DEFAULT_CARD_SIZES[id]}
                        gridRef={gridRef}
                        onResize={handleCardResize}
                        editMode={editMode}
                      >
                        {cardRegistry[id].render()}
                      </SortableCard>
                    ))}
                  </div>
                </SortableContext>
                <DragOverlay dropAnimation={DROP_ANIMATION}>
                  {activeCardId ? (
                    <div className="db-slot shadow-2xl cursor-grabbing h-full">
                      {cardRegistry[activeCardId].render()}
                    </div>
                  ) : null}
                </DragOverlay>
              </DndContext>
            );
          })()
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <Skeleton className="lg:col-span-12 h-[260px] rounded-2xl" />
            <Skeleton className="lg:col-span-6 h-[260px] rounded-2xl" />
            <Skeleton className="lg:col-span-6 h-[260px] rounded-2xl" />
            <Skeleton className="lg:col-span-12 h-[260px] rounded-2xl" />
          </div>
        )}
      </div>
      <EditorPickerModal open={showEditorPicker} onOpenChange={setShowEditorPicker} />
      <AddContactDialog
        open={addContactOpen}
        onOpenChange={setAddContactOpen}
        onCreated={(contactId) => setLocation(`/contacts/view/${contactId}`)}
      />
    </>
  );
}
