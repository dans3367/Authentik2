import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CalendarPlus, CheckCheck, ChevronRight, Loader2, Stamp, VolumeX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "wouter";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { usePermissions } from "@/hooks/usePermissions";
import { useTenantPlan } from "@/hooks/useTenantPlan";
import { Skeleton } from "@/components/ui/skeleton";
import { useReduxAuth } from "@/hooks/useReduxAuth";
import { apiRequest } from "@/lib/queryClient";
import { useAppSelector } from "@/store";
import type { AppointmentWithCustomer } from "@/utils/appointment-utils";
import { useStampNotifications } from "@/components/loyalty/StampNotifications";
import "./notifications.css";

const AppointmentDetailsContainer = lazy(() =>
  import("@/components/appointments/AppointmentDetailsContainer").then(module => ({ default: module.AppointmentDetailsContainer })),
);

interface BookingNotification {
  id: string;
  kind: "public_booking";
  createdAt: string;
  unread: boolean;
  appointmentId: string;
  appointmentDate: string;
  customerName: string;
  status: string;
}

const endpoint = "/api/appointments/notifications";

function receivedAt(timestamp: string, locale: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(timestamp)) / 60_000));
  const relative = new Intl.RelativeTimeFormat(locale, { style: "short", numeric: "auto" });
  if (minutes === 0) return relative.format(0, "second");
  if (minutes < 60) return relative.format(-minutes, "minute");
  if (minutes < 1440) return relative.format(-Math.floor(minutes / 60), "hour");
  return new Date(timestamp).toLocaleDateString(locale, { month: "short", day: "numeric" });
}

function useNotifications(bookings: boolean) {
  const { user } = useReduxAuth();
  const shopId = useAppSelector((state) => state.shop.selectedShopId);
  const client = useQueryClient();
  const feed = useQuery<{ notifications: BookingNotification[] }>({
    enabled: bookings,
    queryKey: ["/api/appointments", "notifications", user?.tenantId, user?.id, shopId],
    queryFn: async ({ signal }) => (await apiRequest("GET", endpoint, undefined, { signal })).json(),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    staleTime: 10_000,
    retry: false,
  });
  const items = bookings ? feed.data?.notifications ?? [] : [];
  const unread = items.filter(item => item.unread);

  const markRead = useMutation({
    mutationFn: (ids: string[]) => apiRequest("PATCH", endpoint + "/read", { ids }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["/api/appointments", "notifications"] }),
  });
  return { bookings, feed, items, unread, markRead };
}

export function NotificationBell() {
  const { user } = useReduxAuth();
  const { hasPermission } = usePermissions();
  const { hasAppointments, isLight, isLoading } = useTenantPlan();
  const bookings = hasAppointments && hasPermission("appointments.view");
  const loyalty = !isLight && hasPermission("loyalty.checkout");
  if (!user || isLoading || (!bookings && !loyalty)) return null;
  return <NotificationFeed key={`${user.tenantId}:${user.id}:${loyalty}:${bookings}`}
    tenantId={user.tenantId} userId={user.id} bookings={bookings} loyalty={loyalty} />;
}

// Keep the sound context alive across navigation, while closing the menu
// and any booking details when the current shop or page changes.
function NotificationFeed({ tenantId, userId, bookings, loyalty }: {
  tenantId: string; userId: string; bookings: boolean; loyalty: boolean;
}) {
  const shopId = useAppSelector(state => state.shop.selectedShopId);
  const [location] = useLocation();
  const stamps = useStampNotifications(tenantId, userId, loyalty, location.replace(/\/$/, "") === "/loyalty/requests");
  return <NotificationMenu key={`${shopId}:${location}`} bookings={bookings} stamps={stamps} />;
}

type StampAlerts = ReturnType<typeof useStampNotifications>;

function NotificationMenu({ bookings, stamps }: { bookings: boolean; stamps: StampAlerts }) {
  const { t } = useTranslation();
  const notifications = useNotifications(bookings);
  const { feed, items, unread } = notifications;
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<AppointmentWithCustomer | null>(null);
  const client = useQueryClient();
  const title = t("dashboard.notifications.title");
  const total = unread.length + stamps.count;
  const summary = [
    unread.length && t("dashboard.notifications.unread", { count: unread.length }),
    stamps.count && t("loyalty.pendingCount", { count: stamps.count }),
  ].filter(Boolean).join(", ");
  const label = summary ? `${title}, ${summary}` : title;

  // Keep the agenda, mascot and totals in sync when a new booking arrives.
  const latest = items[0]?.id;
  const previous = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!bookings || !feed.data) return;
    if (previous.current !== undefined && latest && previous.current !== latest) {
      void client.invalidateQueries({ queryKey: ["/api/appointments", "upcoming-dashboard"] });
      void client.invalidateQueries({ queryKey: ["/api/stats/highlights"] });
    }
    previous.current = latest ?? null;
  }, [bookings, client, feed.data, latest]);

  return (
    <>
      <Popover open={open} onOpenChange={next => {
        setOpen(next);
        if (next && bookings && feed.data && feed.isStale && !feed.isFetching) void feed.refetch();
      }}>
        <PopoverTrigger type="button" className="notification-bell" data-testid="button-notifications"
          title={label} aria-label={label} aria-live="polite">
          <Bell size={20} aria-hidden />
          {total > 0 && <span aria-hidden>{total}</span>}
        </PopoverTrigger>
        <PopoverContent align="end" sideOffset={10} collisionPadding={12} aria-label={title}
          className="notification-menu w-[420px] max-w-[calc(100vw-24px)] rounded-3xl p-0 shadow-xl"
          onCloseAutoFocus={event => { if (selected) event.preventDefault(); }}>
          <NotificationList {...notifications} stamps={stamps} total={total} summary={summary}
            onReview={() => setOpen(false)} onOpen={appointment => {
            setOpen(false);
            setSelected(appointment);
          }} />
        </PopoverContent>
      </Popover>
      {selected && <BookingDetails appointment={selected} onClose={() => setSelected(null)} />}
    </>
  );
}

function BookingDetails({ appointment, onClose }: { appointment: AppointmentWithCustomer; onClose: () => void }) {
  return (
    <Suspense fallback={null}>
      <AppointmentDetailsContainer appointment={appointment} open onOpenChange={open => { if (!open) onClose(); }} />
    </Suspense>
  );
}

function NotificationList({ bookings, feed, items, unread, markRead, stamps, total, summary, onReview, onOpen }:
  ReturnType<typeof useNotifications> & {
  stamps: StampAlerts;
  total: number;
  summary: string;
  onReview: () => void;
  onOpen: (appointment: AppointmentWithCustomer) => void;
}) {
  const { t, i18n } = useTranslation();
  const markLabel = t(stamps.count ? "dashboard.notifications.markBookings" : "dashboard.notifications.markAll");
  const bookingError = bookings && feed.isError;
  const loading = (bookings && feed.isLoading) || stamps.loading;
  const openBooking = useMutation({
    mutationFn: async (item: BookingNotification): Promise<AppointmentWithCustomer> => {
      const res = await apiRequest("GET", "/api/appointments/" + encodeURIComponent(item.appointmentId));
      return (await res.json()).appointment;
    },
    onError: () => void feed.refetch(),
  });

  return (
    <div className="notification-panel">
      <div className="notification-heading">
        <h3 className="notification-title">
          <Bell size={19} aria-hidden />
          {t("dashboard.notifications.title")}
          {total > 0 && (
            <span aria-live="polite" className="notification-count">
              <span aria-hidden>{total}</span>
              <span className="sr-only">{summary}</span>
            </span>
          )}
        </h3>
        {!!unread.length && (
          <button type="button" className="notification-action" disabled={markRead.isPending}
            title={markLabel} aria-label={markLabel}
            onClick={() => markRead.mutate(unread.map(item => item.id))}>
            <CheckCheck size={16} aria-hidden />
            <span>{markLabel}</span>
          </button>
        )}
      </div>
      {stamps.count > 0 && (
        <Link href="/loyalty/requests" className="notification-stamps" onClick={onReview}>
          <span className="notification-icon" aria-hidden><Stamp /></span>
          <span>
            <strong>{t("loyalty.pendingCount", { count: stamps.count })}</strong>
            {t("dashboard.notifications.reviewStamps")}
          </span>
          <ChevronRight size={18} aria-hidden />
        </Link>
      )}
      {stamps.enableSound && (
        <button type="button" className="notification-action notification-sound" onClick={stamps.enableSound}>
          <VolumeX size={16} aria-hidden />{t("loyalty.enableSound")}
        </button>
      )}
      {(bookingError || stamps.error) && (
        <div role="alert" className="notification-message">
          <p>{t(bookingError && stamps.error ? "dashboard.notifications.loadError" :
            bookingError ? "dashboard.notifications.bookingError" : "dashboard.notifications.stampError")}</p>
          <button type="button" className="notification-action" onClick={() => {
            if (bookingError) void feed.refetch();
            if (stamps.error) void stamps.retry();
          }}>
            {t("dashboard.notifications.retry")}
          </button>
        </div>
      )}
      {loading && !items.length && !stamps.count && <Skeleton className="mx-5 mb-5 h-16 rounded-2xl" />}
      {!loading && !bookingError && !stamps.error && !items.length && !stamps.count && (
        <div className="notification-message">
          <p>{t("dashboard.notifications.empty")}</p>
          <p>{t(!bookings ? "dashboard.notifications.stampHint" :
            stamps.active ? "dashboard.notifications.combinedHint" : "dashboard.notifications.hint")}</p>
        </div>
      )}
      {items.length > 0 && (
        <ul className="notification-list">
          {items.map(item => (
            <li key={item.id}>
              <button type="button" data-unread={item.unread} disabled={openBooking.isPending}
                onClick={() => openBooking.mutate(item, {
                  onSuccess: appointment => {
                    if (item.unread) markRead.mutate([item.id]);
                    onOpen(appointment);
                  },
                })}>
                <span className="notification-icon" aria-hidden>
                  {openBooking.isPending && openBooking.variables.id === item.id
                    ? <Loader2 className="animate-spin" /> : <CalendarPlus />}
                </span>
                <span>
                  {item.unread && <span className="sr-only">{t("dashboard.notifications.new")} </span>}
                  <strong>{t("dashboard.notifications.booking", {
                    name: item.customerName || t("dashboard.appointments.unknownCustomer"),
                  })}</strong>
                  <time dateTime={item.appointmentDate}>
                    {new Date(item.appointmentDate).toLocaleString(i18n.language, { dateStyle: "medium", timeStyle: "short" })}
                  </time>
                  {item.status !== "scheduled" && <> · {t(`dashboard.appointments.status_${item.status}`, item.status)}</>}
                </span>
                <time dateTime={item.createdAt} title={new Date(item.createdAt).toLocaleString(i18n.language)}>
                  {receivedAt(item.createdAt, i18n.language)}
                </time>
              </button>
            </li>
          ))}
        </ul>
      )}
      {(markRead.isError || openBooking.isError) && (
        <p role="alert" className="px-5 pb-4 text-sm">
          {t(openBooking.isError ? "dashboard.notifications.openError" : "dashboard.notifications.readError")}
        </p>
      )}
    </div>
  );
}
