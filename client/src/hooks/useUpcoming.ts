import { useEffect, useMemo, useReducer } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAppSelector } from "@/store";
import type { AppointmentWithCustomer } from "@/utils/appointment-utils";

const DAY = 24 * 60 * 60 * 1000;

interface Person {
  firstName?: string | null;
  lastName?: string | null;
  email: string;
}

export interface ScheduledEmail {
  id: string;
  to: string[];
  subject: string;
  status: "pending" | "triggered" | "running";
  scheduledAt: string;
  contactId: string | null;
  contact: Person | null;
}

export interface BirthdayContact extends Person {
  id: string;
  birthday?: string | null;
  birthdayUnsubscribedAt?: string | null;
}

export const personName = (person: Person) =>
  [person.firstName, person.lastName].filter(Boolean).join(" ") || person.email;

export const personInitials = (person: Person) =>
  ([person.firstName, person.lastName].map((name) => name?.[0] ?? "").join("") || person.email[0] || "?").toUpperCase();

export const isToday = (date: Date) => date.toDateString() === new Date().toDateString();

// Query data can stay unchanged while an event passes or the local day rolls over.
function useRefreshAt(nextEvent?: number) {
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const midnight = new Date().setHours(24, 0, 0, 0);
  const next = Math.min(nextEvent ?? midnight, midnight);
  useEffect(() => {
    const timer = window.setTimeout(refresh, Math.max(0, next - Date.now()));
    return () => window.clearTimeout(timer);
  }, [next]);
}

/** Only active bookings belong in both the agenda and the mascot's total. */
export function useUpcomingAppointments(enabled = true) {
  const selectedShopId = useAppSelector((state) => state.shop.selectedShopId);
  const { data, isLoading, isError } = useQuery<{ appointments: AppointmentWithCustomer[] }>({
    queryKey: ["/api/appointments", "upcoming-dashboard", { shopId: selectedShopId }],
    queryFn: async () => (await apiRequest("GET", "/api/appointments")).json(),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    enabled,
  });
  const now = Date.now();
  const time = (appointment: AppointmentWithCustomer) => new Date(appointment.appointmentDate).getTime();
  const appointments = (data?.appointments ?? [])
    .filter(({ status }) => status === "scheduled" || status === "confirmed")
    .filter((appointment) => time(appointment) > now && time(appointment) <= now + 7 * DAY)
    .sort((a, b) => time(a) - time(b));
  useRefreshAt(appointments.length ? time(appointments[0]) : undefined);
  return { appointments, isLoading, isError };
}

interface EmailPage {
  scheduled: ScheduledEmail[];
  next?: { taskOffset: number; yearlyOffset: number } | null;
}

/** Keep the usual preview, but never cut today's emails off at the page boundary. */
async function upcomingEmails(signal: AbortSignal) {
  const url = "/api/scheduled-emails/upcoming?limit=20";
  const fetchPage = async (path: string): Promise<EmailPage> =>
    (await apiRequest("GET", path, undefined, { signal })).json();
  let { scheduled = [], next } = await fetchPage(url);
  while (next && scheduled.length && isToday(new Date(scheduled[scheduled.length - 1].scheduledAt))) {
    const page = await fetchPage(`${url}&taskOffset=${next.taskOffset}&yearlyOffset=${next.yearlyOffset}`);
    const today = page.scheduled.filter(email => isToday(new Date(email.scheduledAt)));
    scheduled.push(...today);
    if (!today.length || today.length < page.scheduled.length) break;
    next = page.next;
  }
  return scheduled;
}

export function useUpcomingEmails() {
  const selectedShopId = useAppSelector((state) => state.shop.selectedShopId);
  const { data, isLoading, isError } = useQuery({
    queryKey: ["/api/scheduled-emails/upcoming", { shopId: selectedShopId, day: new Date().toDateString() }],
    queryFn: ({ signal }) => upcomingEmails(signal),
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
  const now = Date.now();
  const emails = (data ?? []).filter((email) =>
    ["pending", "triggered", "running"].includes(email.status) && Date.parse(email.scheduledAt) > now);
  useRefreshAt(emails.length ? Date.parse(emails[0].scheduledAt) : undefined);
  return { emails, isLoading, isError };
}

/** Birthdays in the next 30 days, soonest first. */
export function useUpcomingBirthdays() {
  const selectedShopId = useAppSelector((state) => state.shop.selectedShopId);
  const { data, isLoading, isError } = useQuery<{ contacts: BirthdayContact[] }>({
    queryKey: ["/api/email-contacts", { shopId: selectedShopId }],
    queryFn: async () => (await apiRequest("GET", "/api/email-contacts?limit=1000")).json(),
    staleTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
  const birthdays = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return (data?.contacts ?? [])
      .flatMap((contact) => {
        if (!contact.birthday) return [];
        const [, month, day] = contact.birthday.split("-").map(Number);
        let date = new Date(today.getFullYear(), month - 1, day);
        if (date < today) date = new Date(today.getFullYear() + 1, month - 1, day);
        // Rounding absorbs the hour that daylight saving adds or removes.
        const days = Math.round((date.getTime() - today.getTime()) / DAY);
        return days <= 30 ? [{ contact, date, days }] : [];
      })
      .sort((a, b) => a.days - b.days);
  }, [data]);
  return { birthdays, isLoading, isError };
}
