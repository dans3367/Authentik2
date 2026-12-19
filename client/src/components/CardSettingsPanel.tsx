import { Link } from "wouter";
import { differenceInCalendarDays, startOfDay } from "date-fns";
import { useTranslation } from "react-i18next";
import { Cake, CheckCircle, Settings, XCircle } from "lucide-react";
import { Switch } from "@/components/ui/switch";

interface Customer {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string;
  birthday?: string | null;
  birthdayEmailEnabled?: boolean;
}

interface CardSettingsProps {
  birthday?: boolean;
  enabled: boolean;
  pending: boolean;
  onToggle: () => void;
  contacts: Customer[];
  loading: boolean;
}

export function CardSettingsPanel({
  birthday,
  enabled,
  pending,
  onToggle,
  contacts,
  loading,
}: CardSettingsProps) {
  const { t, i18n } = useTranslation();
  const today = startOfDay(new Date());
  const withBirthdays = contacts.filter((contact) => contact.birthday);
  const upcoming = withBirthdays
    .map((contact) => {
      const [, month, day] = contact.birthday!.split("-").map(Number);
      const date = new Date(today.getFullYear(), month - 1, day);
      if (date < today) date.setFullYear(today.getFullYear() + 1);
      return { contact, date, days: differenceInCalendarDays(date, today) };
    })
    .filter(({ days }) => days >= 0 && days <= 30)
    .sort((a, b) => a.days - b.days)
    .slice(0, 5);
  const toggleLabel = t(birthday ? "birthdays.settings.enableBirthdayEmails" : "ecards.settings.enableTitle");
  return (
    <div className="gc-settings">
      <section className="gc-panel">
        <h2>
          <Settings />
          {t(birthday ? "birthdays.settings.title" : "ecards.settings.title")}
        </h2>
        <div className="gc-toggle">
          <div>
            <label htmlFor="gc-enabled">{toggleLabel}</label>
            <p>
              {t(
                birthday
                  ? "birthdays.settings.enableBirthdayEmailsDescription"
                  : "ecards.settings.enableDescription",
              )}
            </p>
          </div>
          <Switch id="gc-enabled" checked={enabled} onCheckedChange={onToggle} disabled={pending} />
        </div>
        <dl>
          <div>
            <dt>{t("birthdays.settings.withBirthdays")}</dt>
            <dd>{loading ? "—" : withBirthdays.length}</dd>
          </div>
          <div>
            <dt>{t("birthdays.settings.birthdayEmailsEnabled")}</dt>
            <dd>{loading ? "—" : withBirthdays.filter((c) => c.birthdayEmailEnabled).length}</dd>
          </div>
        </dl>
        {!loading && <p>{t("cards.ui.localOverview", { count: contacts.length })}</p>}
      </section>
      <section className="gc-panel">
        <h2>
          <Cake />
          {t("birthdays.settings.upcomingBirthdays")}
        </h2>
        {loading ? (
          <p aria-busy="true">…</p>
        ) : (
          <>
            <p>{t("cards.ui.localOverview", { count: contacts.length })}</p>
            {upcoming.length === 0 && <p className="gc-empty">{t("birthdays.settings.noBirthdays30Days")}</p>}
            {upcoming.map(({ contact, date, days }) => (
              <Link key={contact.id} href={`/contacts/view/${contact.id}`} className="gc-person">
                <span>
                  {[contact.firstName, contact.lastName].filter(Boolean).join(" ") || contact.email}
                  <small>
                    {date.toLocaleDateString(i18n.language, { month: "short", day: "numeric" })} ·{" "}
                    {days === 0
                      ? t("dashboard.birthdays.today")
                      : days === 1
                        ? t("dashboard.birthdays.tomorrow")
                        : t("dashboard.birthdays.inDays", { count: days })}
                  </small>
                </span>
                {contact.birthdayEmailEnabled ? (
                  <CheckCircle size={18} aria-label={t("cards.ui.on")} />
                ) : (
                  <XCircle size={18} aria-label={t("cards.ui.off")} />
                )}
              </Link>
            ))}
          </>
        )}
      </section>
    </div>
  );
}
