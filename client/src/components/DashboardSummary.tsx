import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { isToday, useUpcomingAppointments, useUpcomingBirthdays, useUpcomingEmails } from "@/hooks/useUpcoming";

/** Zippy, saying what is left today. */
export function DashboardSummary({ appointments: hasAppointments, scope }: { appointments: boolean; scope: string }) {
  const { t, i18n } = useTranslation();
  const upcoming = useUpcomingAppointments(hasAppointments);
  const scheduled = useUpcomingEmails();
  const people = useUpcomingBirthdays();
  // Without all three, "all clear" could be wrong.
  const ready = [upcoming, scheduled, people].every(({ isLoading, isError }) => !isLoading && !isError);

  const appointments = hasAppointments ? upcoming.appointments.filter((appointment) =>
    isToday(new Date(appointment.appointmentDate)) && ["scheduled", "confirmed"].includes(appointment.status)).length : 0;
  const emails = scheduled.emails.filter((email) => isToday(new Date(email.scheduledAt))).length;
  const today = people.birthdays.filter(({ days }) => days === 0).map(({ contact }) => contact);
  const say = (key: string, options?: Record<string, unknown>) => t("dashboard.summary." + key, options);

  const name = today[0]?.firstName;
  const birthday = today.length === 1 && name ? say("birthdayOf", { name }) : say("birthdays", { count: today.length });
  const work = [
    appointments > 0 && say("appointments", { count: appointments }),
    emails > 0 && say("emails", { count: emails }),
  ].filter((part): part is string => !!part);

  // Birthdays are reminders and don't count toward today's work.
  const pose = ready && appointments + emails === 0 ? "clear" : "tasks";
  const mascot = useRef<HTMLImageElement>(null);
  const lastStatus = useRef<{ scope: string; pose: string } | null>(null);
  useEffect(() => {
    // Only a confirmed tasks → clear transition should trigger the hop.
    if (!ready) return;
    let previous = lastStatus.current?.scope === scope ? lastStatus.current.pose : null;
    try {
      const key = `dashboard:zippy:${scope}`;
      previous ??= sessionStorage.getItem(key);
      sessionStorage.setItem(key, pose);
    } catch {
      // The in-memory status still works when browser storage is disabled.
    }
    lastStatus.current = { scope, pose };
    if (previous === "tasks" && pose === "clear" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      mascot.current?.classList.add("db-zippy-hop");
    }
  }, [ready, pose, scope]);

  let title = say("clear");
  let detail = today.length ? say("plus", { what: birthday }) : "";
  if (appointments > 0) {
    title = say("left", { count: appointments + emails });
    detail = new Intl.ListFormat(i18n.language).format(work);
  } else if (emails > 0) {
    title = say("emailsToday", { count: emails });
  }

  return (
    <div className="db-zippy" data-pose={pose}>
      {ready && (
        <p data-testid="dashboard-summary">
          <strong>{title}</strong>
          {detail}
        </p>
      )}
      <img
        ref={mascot}
        key={`${scope}:${pose}`}
        src={`/images/zippy-${pose}.webp`}
        onAnimationEnd={(event) => event.currentTarget.classList.remove("db-zippy-hop")}
        alt=""
        width="720"
        height="720"
      />
    </div>
  );
}
