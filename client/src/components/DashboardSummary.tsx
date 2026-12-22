import { useTranslation } from "react-i18next";
import { isToday, useUpcomingAppointments, useUpcomingBirthdays, useUpcomingEmails } from "@/hooks/useUpcoming";

/** Zippy, saying what is left today. */
export function DashboardSummary({ appointments: hasAppointments }: { appointments: boolean }) {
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

  let title = say("clear");
  let detail = "";
  if (appointments > 0) {
    title = say("left", { count: appointments + emails });
    detail = new Intl.ListFormat(i18n.language).format(work);
  } else if (emails > 0) {
    title = say("emailsToday", { count: emails });
    if (today.length) detail = say("plus", { what: birthday });
  } else if (today.length) {
    title = say("clear");
    detail = say("plus", { what: birthday });
  }

  return (
    <div className="db-zippy">
      {ready && (
        <p data-testid="dashboard-summary">
          <strong>{title}</strong>
          {detail}
        </p>
      )}
      <img src="/images/zippy.webp" alt="" width="720" height="720" />
    </div>
  );
}
