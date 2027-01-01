import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, startOfDay, startOfMonth, startOfWeek } from "date-fns";
import { Cake, ChevronLeft, ChevronRight, Pencil, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { isBirthdayDate } from "@shared/birthdayDate";
import { personName, type BirthdayContact } from "@/hooks/useUpcoming";
import { usePermissions } from "@/hooks/usePermissions";
import { apiRequest } from "@/lib/queryClient";
import { BirthdayCalendarDialog } from "./BirthdayCalendarDialog";
import "./birthday-calendar.css";

type Entry = { contact: BirthdayContact; date: Date };

function groupBirthdays(contacts: BirthdayContact[], days: Date[]) {
  const groups = days.map(() => [] as BirthdayContact[]);
  for (const contact of contacts) {
    if (!isBirthdayDate(contact.birthday)) continue;
    // Celebrate Feb 29 on Feb 28 in other years, like the birthday card scheduler.
    const day = Math.min(Number(contact.birthday.slice(8)), days.length);
    if (Number(contact.birthday.slice(0, 4)) <= days[0].getFullYear()) {
      groups[day - 1].push(contact);
    }
  }
  return groups;
}

export function BirthdayCalendar({ shopId }: { shopId: string | null }) {
  const { t, i18n } = useTranslation();
  const { hasPermission } = usePermissions();
  const canCreate = hasPermission("contacts.create");
  const canEdit = hasPermission("contacts.edit");
  const today = startOfDay(new Date());
  const [month, setMonth] = useState(() => startOfMonth(today));
  const [draft, setDraft] = useState<{ date: Date; contact?: BirthdayContact } | null>(null);
  const monthNumber = format(month, "MM");
  const { data, isLoading, isError, refetch } = useQuery<{ contacts: BirthdayContact[] }>({
    queryKey: ["/api/email-contacts", "birthday-calendar", shopId, monthNumber],
    queryFn: async ({ signal }) => (await apiRequest("GET", `/api/birthday-calendar?month=${monthNumber}`, undefined, { signal })).json(),
    // Moving a birthday can invalidate a month just as it goes off screen.
    gcTime: 0,
  });

  const days = eachDayOfInterval({ start: month, end: endOfMonth(month) });
  const groups = groupBirthdays(data?.contacts ?? [], days);
  const entries = groups.flatMap((group, index) => group.map(contact => ({ contact, date: days[index] })));
  const upcoming = entries.filter(entry => entry.date >= today);
  const past = entries.filter(entry => entry.date < today);
  const monthLabel = month.toLocaleDateString(i18n.language, { month: "long", year: "numeric" });
  const weekday = new Intl.DateTimeFormat(i18n.language, { weekday: "short" });
  const fullDate = new Intl.DateTimeFormat(i18n.language, { dateStyle: "full" });
  const canAdd = canCreate || canEdit;

  function renderEntry({ contact, date }: Entry) {
    return (
      <button type="button" key={contact.id} className="bc-person" disabled={!canEdit}
        onClick={() => setDraft({ date, contact })}>
        <time dateTime={format(date, "yyyy-MM-dd")} aria-current={isSameDay(date, today) ? "date" : undefined}>
          {weekday.format(date)}<strong>{date.getDate()}</strong>
        </time>
        <span className="min-w-0">
          <strong className="block truncate">{personName(contact)}</strong>
          <small className="gc-note block truncate">
            {isSameDay(date, today) ? t("dashboard.birthdays.today") : contact.email}
          </small>
        </span>
        {canEdit && <Pencil size={15} className="ml-auto shrink-0" aria-label={t("birthdays.modal.editTitle")} />}
      </button>
    );
  }

  return (
    <div className="bc-layout">
      <section className="gc-panel bc-month" aria-label={t("birthdays.calendar.tab")}>
        <div className="bc-header">
          <h2 aria-live="polite">{monthLabel}</h2>
          <button type="button" onClick={() => setMonth(startOfMonth(today))}>{t("dashboard.appointments.today")}</button>
          <button type="button" aria-label={t("birthdays.calendar.previous")} onClick={() => setMonth(addMonths(month, -1))}>
            <ChevronLeft size={18} />
          </button>
          <button type="button" aria-label={t("birthdays.calendar.next")} onClick={() => setMonth(addMonths(month, 1))}>
            <ChevronRight size={18} />
          </button>
        </div>
        {canAdd && <p className="gc-note">{t("birthdays.calendar.hint")}</p>}
        <div className="bc-grid" aria-busy={isLoading}>
          {eachDayOfInterval({ start: startOfWeek(month), end: endOfWeek(month) }).map(day => (
            <span key={day.getDay()}>{weekday.format(day)}</span>
          ))}
          {days.map((date, index) => {
            const people = groups[index];
            const first = people[0];
            const label = [fullDate.format(date), ...people.map(personName)].join(", ");
            return (
              <button key={index} type="button" disabled={!canAdd} aria-label={label} title={label}
                aria-current={isSameDay(date, today) ? "date" : undefined}
                className={first ? "bc-occupied" : undefined}
                style={{ gridColumnStart: date.getDay() + 1 }}
                onClick={() => setDraft({ date })}>
                <span>{date.getDate()}</span>
                {first && <small>
                  <Cake size={15} aria-hidden />
                  <span className="truncate">{first.firstName || personName(first)}</span>
                  {people.length > 1 && <b>+{people.length - 1}</b>}
                </small>}
              </button>
            );
          })}
        </div>
      </section>

      <section className="gc-panel bc-agenda">
        <h2 className="gc-title"><Cake />{month < startOfMonth(today) ? t("birthdays.calendar.month", {
          month: month.toLocaleDateString(i18n.language, { month: "long" }),
        }) : t("birthdays.overview.upcomingBirthdays")}</h2>
        <div className="bc-list" aria-live="polite">
          {isLoading ? <p className="gc-empty">{t("common.loading")}…</p> : isError ? (
            <button type="button" className="gc-note underline" onClick={() => refetch()}>{t("birthdays.calendar.retry")}</button>
          ) : (
            <>
              {!entries.length && <p className="gc-empty">{t("birthdays.calendar.empty")}</p>}
              {!upcoming.length && !!past.length && isSameMonth(month, today) &&
                <p className="gc-note">{t("birthdays.calendar.noMore")}</p>}
              {upcoming.map(renderEntry)}
              {!!past.length && isSameMonth(month, today) && <h3>{t("birthdays.calendar.earlier")}</h3>}
              {past.map(renderEntry)}
            </>
          )}
        </div>
        {canAdd && <button type="button" className="nl-btn nl-primary" onClick={() => setDraft({
          date: isSameMonth(month, today) ? today : month,
        })}><Plus size={17} />{t("birthdays.modal.addTitle")}</button>}
      </section>
      {draft && <BirthdayCalendarDialog {...draft} shopId={shopId} canCreate={canCreate} canEdit={canEdit}
        onClose={() => setDraft(null)}
        onSaved={(birthMonth) => {
          setMonth(new Date(month.getFullYear(), birthMonth - 1, 1));
          setDraft(null);
        }} />}
    </div>
  );
}
