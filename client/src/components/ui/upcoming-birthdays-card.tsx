import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAppSelector } from "@/store";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  CakeIcon,
  CheckCircle,
  XCircle,
  ChevronRight,
  AlertTriangle,
  PartyPopper,
  Gift,
} from "lucide-react";
import { useLocation } from "wouter";
import { useTranslation } from "react-i18next";

interface Contact {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  status: "active" | "unsubscribed" | "bounced" | "pending";
  birthday?: string | null;
  birthdayEmailEnabled?: boolean;
  birthdayUnsubscribedAt?: Date | null;
}

function getInitials(contact: Contact): string {
  if (contact.firstName && contact.lastName) {
    return `${contact.firstName[0]}${contact.lastName[0]}`.toUpperCase();
  }
  if (contact.firstName) return contact.firstName[0].toUpperCase();
  if (contact.lastName) return contact.lastName[0].toUpperCase();
  return contact.email[0].toUpperCase();
}

const avatarColors = ["bg-[var(--lilac)]", "bg-[var(--blue)]", "bg-[var(--peach)]", "bg-[var(--green)]", "bg-[var(--pink)]"];

export function UpcomingBirthdaysCard() {
  const [, setLocation] = useLocation();
  const { t, i18n } = useTranslation();
  const selectedShopId = useAppSelector((state) => state.shop.selectedShopId);

  const { data: contactsData, isLoading } = useQuery({
    queryKey: ["/api/email-contacts", { shopId: selectedShopId }],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/email-contacts?limit=1000`);
      return response.json();
    },
    staleTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const contacts: Contact[] = contactsData?.contacts || [];
  const customersWithBirthdays = contacts.filter((contact) => contact.birthday);

  const upcomingBirthdays = customersWithBirthdays
    .filter((contact) => {
      if (!contact.birthday) return false;
      const [, month, day] = contact.birthday.split("-").map(Number);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const thisYearBirthday = new Date(today.getFullYear(), month - 1, day);
      thisYearBirthday.setHours(0, 0, 0, 0);
      const nextBirthday = thisYearBirthday < today
        ? new Date(today.getFullYear() + 1, month - 1, day)
        : thisYearBirthday;
      nextBirthday.setHours(0, 0, 0, 0);
      const daysUntilBirthday = Math.ceil((nextBirthday.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      return daysUntilBirthday >= 0 && daysUntilBirthday <= 30;
    })
    .sort((a, b) => {
      const getDaysUntil = (birthday: string) => {
        const [, month, day] = birthday.split("-").map(Number);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const thisYearBirthday = new Date(today.getFullYear(), month - 1, day);
        thisYearBirthday.setHours(0, 0, 0, 0);
        const nextBirthday = thisYearBirthday < today
          ? new Date(today.getFullYear() + 1, month - 1, day)
          : thisYearBirthday;
        nextBirthday.setHours(0, 0, 0, 0);
        return Math.ceil((nextBirthday.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      };
      return getDaysUntil(a.birthday!) - getDaysUntil(b.birthday!);
    })
    .slice(0, 6);

  const getContactName = (contact: Contact) => {
    if (contact.firstName && contact.lastName) return `${contact.firstName} ${contact.lastName}`;
    if (contact.firstName) return contact.firstName;
    if (contact.lastName) return contact.lastName;
    return contact.email;
  };

  if (isLoading) {
    return (
      <Card className="db-card">
        <CardHeader className="db-head">
          <CardTitle className="db-title">
            <div className="db-icon bg-[var(--pink)]">
              <CakeIcon />
            </div>
            {t("dashboard.birthdays.title")}
          </CardTitle>
        </CardHeader>
        <CardContent className="px-5 pb-5 pt-4">
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-6 w-6 border-2 border-pink-200 border-t-pink-500" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="db-card">
      <CardHeader className="db-head">
        <div className="db-heading">
          <CardTitle className="db-title">
            <div className="db-icon bg-[var(--pink)]">
              <CakeIcon />
            </div>
            {t("dashboard.birthdays.title")}
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setLocation("/birthdays")}
            className="db-link"
            data-testid="button-view-all-birthdays"
          >
            {t("dashboard.birthdays.viewAll")}
            <ChevronRight className="h-3 w-3 ml-0.5" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="px-5 pb-5 pt-2">
        {upcomingBirthdays.length === 0 ? (
          <div className="db-empty text-center space-y-3">
            <div className="db-icon mx-auto bg-[var(--pink)]">
              <Gift />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground/80 mb-0.5">
                {t("dashboard.birthdays.noBirthdaysTitle")}
              </p>
              <p className="text-xs text-[var(--nl-muted)]">
                {t("dashboard.birthdays.noBirthdaysDesc")}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setLocation("/birthdays")}
              className="db-link mx-auto mt-2"
            >
              {t("dashboard.birthdays.manage")}
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-[var(--nl-muted)] px-0.5">
              <span className="font-semibold">
                {t("dashboard.birthdays.upcoming", { count: upcomingBirthdays.length })}
              </span>
              <span>{t("dashboard.birthdays.next30Days")}</span>
            </div>

            {/* Grid layout for birthdays */}
            <div className="db-birthdays">
              {upcomingBirthdays.map((contact, index) => {
                const getDaysUntil = (birthday: string) => {
                  const [, month, day] = birthday.split("-").map(Number);
                  const today = new Date();
                  today.setHours(0, 0, 0, 0);
                  const thisYearBirthday = new Date(today.getFullYear(), month - 1, day);
                  thisYearBirthday.setHours(0, 0, 0, 0);
                  const nextBirthday = thisYearBirthday < today
                    ? new Date(today.getFullYear() + 1, month - 1, day)
                    : thisYearBirthday;
                  nextBirthday.setHours(0, 0, 0, 0);
                  return Math.ceil((nextBirthday.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                };
                const daysUntil = contact.birthday ? getDaysUntil(contact.birthday) : 0;
                const isToday = daysUntil === 0;

                return (
                  <div
                    key={contact.id}
                    onClick={() => setLocation(`/contacts/view/${contact.id}`)}
                    className={`flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all duration-200 ${
                      isToday
                        ? "bg-gradient-to-r from-pink-500/[0.06] to-rose-500/[0.04] dark:from-pink-500/10 dark:to-rose-500/[0.06] border border-pink-200/40 dark:border-pink-500/15 hover:shadow-md"
                        : "hover:bg-muted/40 border border-transparent"
                    }`}
                  >
                    {/* Avatar */}
                    <div
                      className={`db-avatar ${avatarColors[index % avatarColors.length]}`}
                    >
                      <span>
                        {getInitials(contact)}
                      </span>
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="font-semibold text-sm text-foreground/90 truncate leading-tight">
                          {getContactName(contact)}
                        </p>
                        {isToday && <PartyPopper className="w-3 h-3 text-pink-500 flex-shrink-0" />}
                      </div>
                      <p className="text-[11px] text-[var(--nl-muted)] mt-0.5">
                        {contact.birthday && (() => {
                          const [, month, day] = contact.birthday.split("-").map(Number);
                          const displayDate = new Date(2000, month - 1, day);
                          const dateStr = displayDate.toLocaleDateString(i18n.language, { month: "short", day: "numeric" });
                          const dayText = isToday
                            ? t("dashboard.birthdays.today")
                            : daysUntil === 1
                              ? t("dashboard.birthdays.tomorrow")
                              : t("dashboard.birthdays.inDays", { count: daysUntil });
                          return `${dateStr} · ${dayText}`;
                        })()}
                      </p>
                    </div>

                    {/* Status */}
                    {contact.birthdayUnsubscribedAt ? (
                      <span title={t("dashboard.birthdays.unsubscribedTitle")}>
                        <AlertTriangle className="h-3.5 w-3.5 text-orange-500/70 flex-shrink-0" />
                      </span>
                    ) : contact.birthdayEmailEnabled ? (
                      <CheckCircle className="h-3.5 w-3.5 text-emerald-500/70 flex-shrink-0" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 text-muted-foreground/30 flex-shrink-0" />
                    )}
                  </div>
                );
              })}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setLocation("/birthdays")}
              className="db-link w-full mt-1"
            >
              {t("dashboard.birthdays.manageBirthdaySettings")}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
