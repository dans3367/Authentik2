import { useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { useTranslation } from "react-i18next";
import { ArrowUpRight, CalendarDays, CalendarPlus, Mail } from "lucide-react";
import { AppointmentDetailsContainer, CreateAppointmentDialog } from "@/components/appointments";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  isToday, personInitials, personName, useUpcomingAppointments, useUpcomingEmails, type ScheduledEmail,
} from "@/hooks/useUpcoming";
import type { AppointmentWithCustomer } from "@/utils/appointment-utils";

interface AgendaEvent {
  id: string;
  date: Date;
  title: string;
  detail: string;
  end?: string;
  icon: ReactNode;
  onOpen?: () => void;
}

export const avatarColors = [
  "bg-[var(--lilac)]", "bg-[var(--blue)]", "bg-[var(--peach)]", "bg-[var(--green)]", "bg-[var(--yellow)]",
];

function duration(minutes?: number | null) {
  if (!minutes) return;
  const hours = Math.floor(minutes / 60);
  return [hours && `${hours}h`, minutes % 60 && `${minutes % 60}m`].filter(Boolean).join(" ");
}

/** Events grouped by day. */
function Agenda({ events, unit }: { events: AgendaEvent[]; unit: "events" | "emails" }) {
  const { t, i18n } = useTranslation();
  const format = (date: Date, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(i18n.language, options).format(date);
  const now = new Date();
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);

  const days: { date: Date; events: AgendaEvent[] }[] = [];
  for (const event of events) {
    const last = days.at(-1);
    if (last?.date.toDateString() === event.date.toDateString()) last.events.push(event);
    else days.push({ date: event.date, events: [event] });
  }

  return (
    <div className="db-agenda">
      {days.map(({ date, events }) => {
        const today = isToday(date);
        const near = today || date.toDateString() === tomorrow.toDateString();
        return (
          <section key={date.toDateString()}>
            <h4>
              <strong>
                {today
                  ? t("dashboard.appointments.today")
                  : near
                    ? t("dashboard.appointments.tomorrow")
                    : format(date, { weekday: "long" })}
              </strong>
              {format(date, {
                month: "short",
                day: "numeric",
                ...(near && { weekday: "short" }),
                ...(date.getFullYear() !== now.getFullYear() && { year: "numeric" }),
              })}
              <span>{t(`dashboard.comingUp.${today ? "left" : unit}`, { count: events.length })}</span>
            </h4>
            <ul>
              {events.map((event) => {
                const parts = new Intl.DateTimeFormat(i18n.language, { hour: "numeric", minute: "2-digit" }).formatToParts(event.date);
                const period = parts.find((part) => part.type === "dayPeriod")?.value;
                return (
                  <li key={event.id}>
                    <button type="button" disabled={!event.onOpen} onClick={event.onOpen}>
                      <time dateTime={event.date.toISOString()}>
                        {parts.filter((part) => part.type !== "dayPeriod").map((part) => part.value).join("").trim()}
                        {period && <small>{period}</small>}
                      </time>
                      {event.icon}
                      <span className="db-event-text">
                        <strong>{event.title}</strong>
                        <small>{event.detail}</small>
                      </span>
                      {event.end && <small>{event.end}</small>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function AgendaSkeleton() {
  return (
    <div className="space-y-2 px-5 pb-5" aria-hidden="true">
      {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-12 rounded-xl" />)}
    </div>
  );
}

function Empty({ icon, title, text, children }: { icon: ReactNode; title: string; text: string; children: ReactNode }) {
  return (
    <div className="db-empty">
      {icon}
      <p>{title}</p>
      <p>{text}</p>
      {children}
    </div>
  );
}

function EmptyEmails() {
  const { t } = useTranslation();
  return (
    <Empty
      icon={<span className="db-icon bg-[var(--blue)]"><Mail /></span>}
      title={t("dashboard.scheduledEmails.noEmailsTitle")}
      text={t("dashboard.scheduledEmails.noEmailsDesc")}
    >
      <Link href="/contacts" className="db-link">{t("dashboard.scheduledEmails.scheduleNew")}</Link>
    </Empty>
  );
}

function useEmailEvents() {
  const { t } = useTranslation();
  const [, setLocation] = useLocation();
  const { emails, isLoading } = useUpcomingEmails();
  const toEvent = (email: ScheduledEmail, icon: ReactNode): AgendaEvent => ({
    id: "email-" + email.id,
    date: new Date(email.scheduledAt),
    title: email.subject || t("dashboard.scheduledEmails.noSubject", "No subject"),
    detail: t("dashboard.comingUp.to", { name: email.contact ? personName(email.contact) : email.to[0] ?? "—" }),
    end: t(`dashboard.scheduledEmails.${email.status}`),
    icon,
    onOpen: email.contactId ? () => setLocation(`/contacts/view/${email.contactId}/scheduled`) : undefined,
  });
  return { emails, isLoading, toEvent };
}

/** For accounts without appointments. */
export function ScheduledEmailsCard() {
  const { t } = useTranslation();
  const { emails, isLoading, toEvent } = useEmailEvents();
  return (
    <Card className="db-card" data-testid="dashboard-scheduled-emails">
      <div className="db-heading db-head">
        <h3 className="db-title">
          {t("dashboard.comingUp.scheduledEmails")}
          {emails.length > 0 && <span className="db-count">{emails.length}</span>}
        </h3>
        <Link className="db-link" href="/contacts">
          {t("dashboard.home.viewAll")} <ArrowUpRight size={15} />
        </Link>
      </div>
      {isLoading ? <AgendaSkeleton /> : emails.length === 0 ? <EmptyEmails /> : (
        <Agenda
          unit="emails"
          events={emails.map((email, index) => toEvent(email,
            <span className={`db-avatar ${avatarColors[index % avatarColors.length]}`} aria-hidden="true">
              {personInitials(email.contact ?? { email: email.to[0] ?? "" })}
            </span>,
          ))}
        />
      )}
    </Card>
  );
}

const TABS = ["all", "appointments", "emails"] as const;

/** Appointments and scheduled emails in one list, for accounts with appointments. */
export function ComingUpCard() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<(typeof TABS)[number]>("all");
  const [selected, setSelected] = useState<AppointmentWithCustomer | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const { appointments, isLoading: loadingAppointments } = useUpcomingAppointments();
  const { emails, isLoading: loadingEmails, toEvent } = useEmailEvents();

  const appointmentEvents = appointments.map((appointment): AgendaEvent => ({
    id: "appointment-" + appointment.id,
    date: new Date(appointment.appointmentDate),
    title: appointment.title,
    detail: [
      appointment.customer ? personName(appointment.customer) : t("dashboard.appointments.unknownCustomer"),
      t(`dashboard.appointments.status_${appointment.status}`, appointment.status),
    ].join(" · "),
    end: duration(appointment.duration),
    icon: <span className="db-icon bg-[var(--peach)]"><CalendarDays aria-hidden /></span>,
    onOpen: () => {
      setSelected(appointment);
      setDetailsOpen(true);
    },
  }));
  const emailEvents = emails.map((email) =>
    toEvent(email, <span className="db-icon bg-[var(--blue)]"><Mail aria-hidden /></span>));

  const events = {
    all: [...appointmentEvents, ...emailEvents].sort((a, b) => a.date.getTime() - b.date.getTime()),
    appointments: appointmentEvents,
    emails: emailEvents,
  };
  const loading = (tab !== "emails" && loadingAppointments) || (tab !== "appointments" && loadingEmails);

  return (
    <Card className="db-card" data-testid="dashboard-coming-up">
      <div className="db-heading db-head">
        <h3 className="db-title">
          {t("dashboard.comingUp.title")}
          {events.all.length > 0 && <span className="db-count">{events.all.length}</span>}
        </h3>
        <Link className="db-link" href={tab === "emails" ? "/contacts" : "/appointments"}>
          {t("dashboard.home.viewAll")} <ArrowUpRight size={15} />
        </Link>
      </div>
      <div className="db-seg" role="group" aria-label={t("dashboard.comingUp.title")}>
        {TABS.map((key) => (
          <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}>
            {t(`dashboard.comingUp.tabs.${key}`)}
            {key !== "all" && events[key].length > 0 && ` ${events[key].length}`}
          </button>
        ))}
      </div>
      {loading ? <AgendaSkeleton /> : events[tab].length > 0 ? (
        <Agenda key={tab} events={events[tab]} unit={tab === "emails" ? "emails" : "events"} />
      ) : tab === "emails" ? <EmptyEmails /> : (
        <Empty
          icon={<span className="db-icon bg-[var(--peach)]"><CalendarDays /></span>}
          title={t("dashboard.appointments.scheduleClear")}
          text={t(tab === "all" ? "dashboard.comingUp.nothing" : "dashboard.appointments.noAppointmentsDesc")}
        >
          <button type="button" className="db-link" onClick={() => setCreateOpen(true)} data-testid="button-schedule-appointment">
            <CalendarPlus size={15} />
            {t("dashboard.appointments.scheduleNew")}
          </button>
        </Empty>
      )}
      <AppointmentDetailsContainer appointment={selected} open={detailsOpen} onOpenChange={setDetailsOpen} />
      <CreateAppointmentDialog open={createOpen} onOpenChange={setCreateOpen} hideTrigger />
    </Card>
  );
}
