import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CalendarPlus, CheckCheck, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLocation } from "wouter";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { usePermissions } from "@/hooks/usePermissions";
import { useTenantPlan } from "@/hooks/useTenantPlan";
import { Skeleton } from "@/components/ui/skeleton";
import { useReduxAuth } from "@/hooks/useReduxAuth";
import { apiRequest } from "@/lib/queryClient";
import { useAppSelector } from "@/store";
import type { AppointmentWithCustomer } from "@/utils/appointment-utils";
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

function useNotifications() {
  const { user } = useReduxAuth();
  const shopId = useAppSelector((state) => state.shop.selectedShopId);
  const client = useQueryClient();
  const feed = useQuery<{ notifications: BookingNotification[] }>({
    queryKey: ["/api/appointments", "notifications", user?.tenantId, user?.id, shopId],
    queryFn: async ({ signal }) => (await apiRequest("GET", endpoint, undefined, { signal })).json(),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    staleTime: 10_000,
    retry: false,
  });
  const items = feed.data?.notifications ?? [];
  const unread = items.filter(item => item.unread);

  const markRead = useMutation({
    mutationFn: (ids: string[]) => apiRequest("PATCH", endpoint + "/read", { ids }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["/api/appointments", "notifications"] }),
  });
  return { feed, items, unread, markRead };
}

export function NotificationBell() {
  const { user } = useReduxAuth();
  const { hasPermission } = usePermissions();
  const { hasAppointments, isLoading } = useTenantPlan();
  const shopId = useAppSelector(state => state.shop.selectedShopId);
  const [location] = useLocation();
  if (!user || isLoading || !hasAppointments || !hasPermission("appointments.view")) return null;
  return <NotificationMenu key={`${user.tenantId}:${user.id}:${shopId}:${location}`} />;
}

function NotificationMenu() {
  const { t } = useTranslation();
  const notifications = useNotifications();
  const { feed, items, unread } = notifications;
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<AppointmentWithCustomer | null>(null);
  const client = useQueryClient();
  const title = t("dashboard.notifications.title");
  const label = unread.length ? `${title}, ${t("dashboard.notifications.unread", { count: unread.length })}` : title;

  // Keep the agenda, mascot and totals in sync when a new booking arrives.
  const latest = items[0]?.id;
  const previous = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!feed.data) return;
    if (previous.current !== undefined && latest && previous.current !== latest) {
      void client.invalidateQueries({ queryKey: ["/api/appointments", "upcoming-dashboard"] });
      void client.invalidateQueries({ queryKey: ["/api/stats/highlights"] });
    }
    previous.current = latest ?? null;
  }, [client, feed.data, latest]);

  return (
    <>
      <Popover open={open} onOpenChange={next => {
        setOpen(next);
        if (next && feed.data && feed.isStale && !feed.isFetching) void feed.refetch();
      }}>
        <PopoverTrigger type="button" className="notification-bell" data-testid="button-notifications"
          title={label} aria-label={label}>
          <Bell size={20} aria-hidden />
          {unread.length > 0 && <span aria-hidden>{unread.length}</span>}
        </PopoverTrigger>
        <PopoverContent align="end" sideOffset={10} collisionPadding={12} aria-label={title}
          className="notification-menu w-[420px] max-w-[calc(100vw-24px)] rounded-3xl p-0 shadow-xl"
          onCloseAutoFocus={event => { if (selected) event.preventDefault(); }}>
          <NotificationList {...notifications} onOpen={appointment => {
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

function NotificationList({ feed, items, unread, markRead, onOpen }: ReturnType<typeof useNotifications> & {
  onOpen: (appointment: AppointmentWithCustomer) => void;
}) {
  const { t, i18n } = useTranslation();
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
          {unread.length > 0 && (
            <span aria-live="polite" className="notification-count">
              <span aria-hidden>{unread.length}</span>
              <span className="sr-only">{t("dashboard.notifications.unread", { count: unread.length })}</span>
            </span>
          )}
        </h3>
        {!!unread.length && (
          <button type="button" className="notification-action" disabled={markRead.isPending}
            title={t("dashboard.notifications.markAll")} aria-label={t("dashboard.notifications.markAll")}
            onClick={() => markRead.mutate(unread.map(item => item.id))}>
            <CheckCheck size={16} aria-hidden />
            <span>{t("dashboard.notifications.markAll")}</span>
          </button>
        )}
      </div>
      {feed.isError ? (
        <div role="alert" className="notification-message">
          <p>{t("dashboard.notifications.loadError")}</p>
          <button type="button" className="notification-action" onClick={() => feed.refetch()}>
            {t("dashboard.notifications.retry")}
          </button>
        </div>
      ) : feed.isLoading ? (
        <Skeleton className="mx-5 mb-5 h-16 rounded-2xl" />
      ) : !items.length ? (
        <div className="notification-message">
          <p>{t("dashboard.notifications.empty")}</p>
          <p>{t("dashboard.notifications.hint")}</p>
        </div>
      ) : (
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
