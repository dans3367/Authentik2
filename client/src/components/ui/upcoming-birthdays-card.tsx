import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import { AlertTriangle, CakeIcon, ChevronRight, Gift } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { avatarColors } from "@/components/ui/agenda-card";
import { personInitials, personName, useUpcomingBirthdays } from "@/hooks/useUpcoming";

/** A row of people when the card is wide and a short list when it is narrow (see .db-birthdays). */
export function UpcomingBirthdaysCard() {
  const { t, i18n } = useTranslation();
  const { birthdays, isLoading } = useUpcomingBirthdays();
  const date = new Intl.DateTimeFormat(i18n.language, { month: "short", day: "numeric" });

  return (
    <Card className="db-card db-birthdays" data-testid="dashboard-birthdays">
      <div className="db-heading db-head">
        <h3 className="db-title">
          <span className="db-icon bg-[var(--pink)]"><CakeIcon /></span>
          <span>
            {t("dashboard.comingUp.birthdays")}
            <small>{t("dashboard.birthdays.next30Days")}</small>
          </span>
        </h3>
        <Link className="db-link" href="/cards?type=birthday&tab=calendar" data-testid="button-view-all-birthdays">
          {t("dashboard.comingUp.manage")} <ChevronRight size={14} />
        </Link>
      </div>
      {isLoading ? (
        <div className="db-people px-5 pb-5"><Skeleton className="h-12 w-full rounded-full" /></div>
      ) : birthdays.length === 0 ? (
        <div className="db-empty">
          <span className="db-icon bg-[var(--pink)]"><Gift /></span>
          <p>{t("dashboard.birthdays.noBirthdaysTitle")}</p>
          <p>{t("dashboard.birthdays.noBirthdaysDesc")}</p>
        </div>
      ) : (
        <ul className="db-people">
          {birthdays.slice(0, 5).map(({ contact, date: birthday, days }, index) => (
            <li key={contact.id}>
              <Link href={`/contacts/view/${contact.id}`} data-today={days === 0 || undefined}>
                <span className={`db-avatar ${avatarColors[index % avatarColors.length]}`} aria-hidden="true">
                  {personInitials(contact)}
                </span>
                <strong>{personName(contact)}</strong>
                {contact.birthdayUnsubscribedAt && (
                  <span title={t("dashboard.birthdays.unsubscribedTitle")}>
                    <AlertTriangle size={14} aria-label={t("dashboard.birthdays.unsubscribedTitle")} />
                  </span>
                )}
                <small>{date.format(birthday)}</small>
                <small>
                  {days === 0
                    ? t("dashboard.appointments.today")
                    : days === 1
                      ? t("dashboard.birthdays.tomorrow")
                      : t("dashboard.birthdays.inDays", { count: days })}
                </small>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
