import { isColorBookingTemplate, resolveBookingTemplate, type BookingTemplate } from "@shared/bookingTemplates";
import { ZippFooter } from "@shared/ZippFooter";
import { AppointmentQRCode } from "@/components/appointments/AppointmentQRCode";
import TurnstileWidget from "@/components/TurnstileWidget";
import { CalendarIllustration } from "@/components/appointments/CalendarIllustration";
import "@/components/newsletter/newsletter.css";
import "@/components/audience.css";
import "@/components/appointments/appointment-dialogs.css";
import "./appointment-public.css";
import { BookingLogo, type LogoBranding, type LogoDisplay } from "@/components/appointments/BookingLogo";
import { BookingHeader, bookingThemes } from "@/components/appointments/BookingTheme";
import { useState, useEffect } from "react";
import { useRoute } from "wouter";
import { useLocationProperty } from "wouter/use-browser-location";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CheckCircle, XCircle, Loader2, Clock, Globe, ArrowLeft, CalendarDays, CalendarX, CalendarPlus, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface BookableSlot {
  startUtc: string;
  endUtc: string;
  label: string;
}
interface SlotsByDate {
  date: string;
  slots: BookableSlot[];
}
interface Branding extends LogoBranding {
  usesBookings: boolean;
  primaryColor: string;
}
interface BookingData {
  bookingTemplate: BookingTemplate;
  logo?: LogoDisplay;
  provider: { name: string };
  branding: Branding;
  turnstileSiteKey: string | null;
  rules: { timezone: string; slotLengthMinutes: number };
  slotsByDate: SlotsByDate[];
}
interface BookingResult {
  id: string;
  startUtc: string;
  durationMinutes: number;
  providerName: string;
  viewPath: string | null;
}
interface SharedBooking {
  logo?: LogoDisplay;
  branding: Branding;
  appointment: {
    id: string;
    title: string;
    status: string;
    location: string | null;
    startUtc: string;
    durationMinutes: number;
  };
}

/**
 * The design being edited, when Management shows this page in its full preview.
 * Only a page of this site can frame it and pass one: frameElement is null otherwise.
 */
function previewedDesign(): Pick<BookingData, "bookingTemplate" | "logo"> | null {
  const design = window.frameElement?.getAttribute("data-booking-design");
  return design ? JSON.parse(design) : null;
}

const visitorTz = Intl.DateTimeFormat().resolvedOptions().timeZone;

function formatSlotTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}
function formatDateHeader(localDate: string): string {
  // localDate is the provider-local YYYY-MM-DD; render it as a friendly day label.
  return new Date(`${localDate}T00:00:00`).toLocaleDateString([], {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}
function formatSlotFull(iso: string): string {
  return new Date(iso).toLocaleString([], {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

// ── Calendar helpers ────────────────────────────────────────────────────────
interface CalendarEvent {
  uid: string;
  title: string;
  description?: string;
  start: Date;
  end: Date;
}
function compactUtc(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
}
function escapeIcs(s: string): string {
  return s.replace(/[\\;,]/g, (c) => "\\" + c).replace(/\n/g, "\\n");
}
function downloadIcs(ev: CalendarEvent) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Authentik//Booking//EN",
    "BEGIN:VEVENT",
    `UID:${ev.uid}@authentik`,
    `DTSTAMP:${compactUtc(new Date())}`,
    `DTSTART:${compactUtc(ev.start)}`,
    `DTEND:${compactUtc(ev.end)}`,
    `SUMMARY:${escapeIcs(ev.title)}`,
    ev.description ? `DESCRIPTION:${escapeIcs(ev.description)}` : "",
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean).join("\r\n");
  const blob = new Blob([lines], { type: "text/calendar" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `event-${ev.uid}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}
function googleCalendarUrl(ev: CalendarEvent): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: ev.title,
    dates: `${compactUtc(ev.start)}/${compactUtc(ev.end)}`,
  });
  if (ev.description) params.set("details", ev.description);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
function outlookCalendarUrl(ev: CalendarEvent): string {
  const params = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: ev.title,
    startdt: ev.start.toISOString(),
    enddt: ev.end.toISOString(),
  });
  if (ev.description) params.set("body", ev.description);
  return `https://outlook.live.com/calendar/0/deeplink/compose?${params.toString()}`;
}

function CalendarMenu({ event }: { event: CalendarEvent }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="ap-slot">
          <CalendarPlus className="h-4 w-4 mr-2" />
          Add to calendar
          <ChevronDown className="h-4 w-4 ml-2" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="center" className="ct-pop w-64">
        <DropdownMenuItem onClick={() => window.open(googleCalendarUrl(event), "_blank", "noopener")}>
          Google Calendar
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => window.open(outlookCalendarUrl(event), "_blank", "noopener")}>
          Outlook.com
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => downloadIcs(event)}>
          Apple Calendar / iPhone (.ics)
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => downloadIcs(event)}>
          Windows Calendar / Outlook (.ics)
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => downloadIcs(event)}>
          Download .ics file
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const DAYS_PER_PAGE = 5;
const DAY_PARTS = [
  { label: "Morning", until: 12 },
  { label: "Afternoon", until: 17 },
  { label: "Evening", until: 24 },
];

/** Shows one day at a time, so a full schedule doesn't become an endless list. */
function DayPicker({ slotsByDate, day, onDay, onPick }: {
  slotsByDate: SlotsByDate[];
  day: string | null;
  onDay: (day: string) => void;
  onPick: (slot: BookableSlot) => void;
}) {
  // Times are in the visitor's timezone, so the days must be too.
  const days = new Map<string, BookableSlot[]>();
  for (const slot of slotsByDate.flatMap(d => d.slots)) {
    const key = new Date(slot.startUtc).toLocaleDateString("en-CA");
    days.set(key, [...(days.get(key) ?? []), slot]);
  }
  const dates = [...days.keys()];
  const index = Math.max(0, dates.indexOf(day ?? ""));
  const start = index - index % DAYS_PER_PAGE;
  const shown = dates.slice(start, start + DAYS_PER_PAGE);
  const slots = days.get(dates[index]) ?? [];
  const format = (date: string, options: Intl.DateTimeFormatOptions) =>
    new Date(`${date}T00:00:00`).toLocaleDateString([], options);

  return (
    <>
      <div className="bt-month">
        <p>{format(dates[index], { month: "long", year: "numeric" })}</p>
        <button type="button" aria-label="Earlier days" disabled={start === 0}
          onClick={() => onDay(dates[start - DAYS_PER_PAGE])}><ChevronLeft size={20} /></button>
        <button type="button" aria-label="Later days" disabled={start + DAYS_PER_PAGE >= dates.length}
          onClick={() => onDay(dates[start + DAYS_PER_PAGE])}><ChevronRight size={20} /></button>
      </div>
      <div className="bt-days" role="group" aria-label="Available days">
        {shown.map(date => (
          <button key={date} type="button" className="bt-day" aria-label={formatDateHeader(date)}
            aria-pressed={date === dates[index]} onClick={() => onDay(date)}>
            <span>{format(date, { weekday: "short" })}</span>
            <strong>{format(date, { day: "numeric" })}</strong>
          </button>
        ))}
      </div>
      <h3 aria-live="polite">{formatDateHeader(dates[index])}</h3>
      {DAY_PARTS.map(({ label, until }, i) => {
        const from = DAY_PARTS[i - 1]?.until ?? 0;
        const open = slots.filter(slot => {
          const hour = new Date(slot.startUtc).getHours();
          return hour >= from && hour < until;
        });
        return open.length > 0 && (
          <div key={label} className="bt-part" role="group" aria-label={label}>
            <h4>{label}</h4>
            <div className="ap-slots">
              {open.map(slot => (
                <Button key={slot.startUtc} variant="outline" size="sm" className="ap-slot" onClick={() => onPick(slot)}>
                  {formatSlotTime(slot.startUtc)}
                </Button>
              ))}
            </div>
          </div>
        );
      })}
    </>
  );
}

export default function PublicBookingPage() {
  const [, params] = useRoute("/book/view/:id");
  const token = useLocationProperty(() => window.location.hash.slice(1));
  return params ? <BookedAppointment key={params.id + token} id={params.id} token={token} /> : <BookingForm />;
}

function BookedAppointment({ id, token }: { id: string; token: string }) {
  const [data, setData] = useState<SharedBooking | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const unavailable = "This link is invalid or has expired.";
    if (!/^[\w-]{43}$/.test(token)) {
      setError(unavailable);
      return;
    }
    fetch(`/api/public/booking/view/${encodeURIComponent(id)}`, {
      headers: { "X-Appointment-View": token },
      signal: controller.signal,
    }).then(async response => {
      if (!response.ok) {
        setError(response.status === 404 ? unavailable : "Please try again later.");
        return;
      }
      setData(await response.json());
    }).catch(() => {
      if (!controller.signal.aborted) setError("Please try again later.");
    });
    return () => controller.abort();
  }, [id, token]);

  if (error) return (
    <Centered>
      <CalendarX className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
      <h2 className="mb-2 text-xl">Appointment unavailable</h2>
      <p>{error}</p>
    </Centered>
  );
  if (!data) return <Centered><Loader2 className="mx-auto animate-spin" />Loading appointment…</Centered>;

  const { appointment, branding } = data;
  const { title, status, startUtc, durationMinutes, location } = appointment;
  const event = {
    uid: appointment.id, title, start: new Date(startUtc),
    end: new Date(Date.parse(startUtc) + durationMinutes * 60_000),
  };
  return (
    <Shell branding={branding} logo={data.logo}>
      <Card>
        <CardContent className="p-5 text-center sm:p-8">
          <span className="ap-confirm-status inline-block rounded-full text-sm font-semibold capitalize" data-status={status}>
            {status.replace("_", " ")}
          </span>
          <h1 className="mt-3">{title}</h1>
          <p>{formatSlotFull(startUtc)} ({durationMinutes} min)</p>
          <p className="mt-1 text-sm text-muted-foreground">Times shown in your timezone ({visitorTz}).</p>
          {location && <p className="mt-2 font-medium">{location}</p>}
          {(status === "scheduled" || status === "confirmed") && (
            <div className="mt-4"><CalendarMenu event={event} /></div>
          )}
          <AppointmentQRCode viewPath={`/book/view/${encodeURIComponent(id)}#${token}`}
            label={branding.usesBookings ? "booking" : "appointment"} current />
        </CardContent>
      </Card>
    </Shell>
  );
}

function BookingForm() {
  const [, params] = useRoute("/book/:slug");
  const slug = params?.slug;

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<BookingData | null>(null);

  const [day, setDay] = useState<string | null>(null);
  const [selected, setSelected] = useState<BookableSlot | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [success, setSuccess] = useState<BookingResult | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [verificationFailed, setVerificationFailed] = useState(false);
  const [preview] = useState(previewedDesign);
  const needsVerification = !!data?.turnstileSiteKey && !turnstileToken;

  const loadSlots = async () => {
    if (!slug) return;
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`/api/public/booking/${slug}`);
      if (res.status === 404) {
        setNotFound(true);
        return;
      }
      if (!res.ok) throw new Error("Failed to load this booking page.");
      setData({ ...await res.json(), ...preview });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSlots();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const template = resolveBookingTemplate(data?.bookingTemplate);
  const themed = template !== "classic";
  const theme = template === "classic" ? undefined : bookingThemes[template];
  const pick = (slot: BookableSlot) => { setSelected(slot); setSubmitError(null); };
  const accent = themed ? "var(--bt-accent)" : data?.branding.primaryColor || "#3B82F6";

  const handleSubmit = async () => {
    if (preview || !slug || !selected || submitting || needsVerification) return;
    setSubmitError(null);
    if (!name.trim() || !email.trim()) {
      setSubmitError("Please enter your name and email.");
      return;
    }
    try {
      setSubmitting(true);
      // A token is single-use, even if the response never reaches the browser.
      setTurnstileToken(null);
      const res = await fetch(`/api/public/booking/${slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startUtc: selected.startUtc, name, email, note: note || null,
          _turnstile_token: turnstileToken ?? undefined,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.status === 201) {
        setSuccess(body.appointment as BookingResult);
        return;
      }
      if (res.status === 409) {
        setSubmitError(body.message || "That time was just taken. Please pick another.");
        setSelected(null);
        await loadSlots();
        return;
      }
      setSubmitError(body.message || "Could not complete your booking.");
    } catch {
      setSubmitError("Could not complete your booking. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  // ── States ────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <Centered>
        <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-blue-600" />
        <p className="text-muted-foreground">Loading availability…</p>
      </Centered>
    );
  }
  if (notFound) {
    return (
      <Centered>
        <XCircle className="h-16 w-16 text-red-500 mx-auto mb-4" />
        <h2 className="text-xl font-semibold text-foreground mb-2">Booking page unavailable</h2>
        <p className="text-muted-foreground">This link is invalid or no longer accepting bookings.</p>
      </Centered>
    );
  }
  if (error || !data) {
    return (
      <Centered>
        <XCircle className="h-16 w-16 text-red-500 mx-auto mb-4" />
        <h2 className="text-xl font-semibold text-foreground mb-2">Something went wrong</h2>
        <p className="text-muted-foreground mb-6">{error || "Please try again later."}</p>
        <Button variant="outline" onClick={loadSlots}>Retry</Button>
      </Centered>
    );
  }

  if (success) {
    const start = new Date(success.startUtc);
    const event: CalendarEvent = {
      uid: success.id,
      title: `${data.branding.usesBookings ? "Booking" : "Appointment"} with ${success.providerName}`,
      description: note.trim() || undefined,
      start,
      end: new Date(start.getTime() + success.durationMinutes * 60_000),
    };
    return (
      <Shell branding={data.branding} booking={data}>
        <Card>
          <CardContent className="p-5 text-center sm:p-8">
            <CheckCircle className="h-16 w-16 mx-auto mb-4" style={{ color: accent }} />
            <h2 className="text-2xl font-semibold text-foreground mb-2">You're booked!</h2>
            <p className="text-muted-foreground">
              {formatSlotFull(success.startUtc)} ({success.durationMinutes} min) with {success.providerName}.
            </p>
            <p className="text-sm text-muted-foreground mt-2">Times shown in your timezone ({visitorTz}).</p>

            <div className="mt-6 flex justify-center">
              <CalendarMenu event={event} />
            </div>
            {success.viewPath && (
              <AppointmentQRCode viewPath={success.viewPath} label={data.branding.usesBookings ? "booking" : "appointment"} />
            )}
          </CardContent>
        </Card>
      </Shell>
    );
  }

  const hasSlots = data.slotsByDate.length > 0;

  return (
    <Shell branding={data.branding} booking={data}>
      {!themed && (
        <div className="mb-6 text-center">
          <h1>Book with {data.provider.name} <CalendarIllustration /></h1>
          <p className="text-muted-foreground mt-1">
            {data.rules.slotLengthMinutes} min · Times shown in {visitorTz}.
            {data.rules.timezone !== visitorTz && ` Provider time zone is ${data.rules.timezone}.`}
          </p>
        </div>
      )}

      {submitError && (
        <div role="alert" className="mb-4 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {submitError}
        </div>
      )}

      {/* Step 2: details form for the selected slot */}
      {selected ? (
        <Card>
          <CardContent className="p-6">
            <button
              disabled={submitting}
              onClick={() => {
                setTurnstileToken(null);
                setVerificationFailed(false);
                setSelected(null);
              }}
              className="mb-4 inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4 mr-1" /> Back to times
            </button>
            {themed && <h2 className="mb-3">Your details</h2>}
            <div className="bt-picked mb-4 flex items-center gap-2 font-medium text-foreground">
              <Clock className="h-4 w-4" style={{ color: accent }} />
              {formatSlotFull(selected.startUtc)}
            </div>
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <Label htmlFor="booking-name">Your name</Label>
                <Input id="booking-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
              </div>
              <div className="flex flex-col gap-1">
                <Label htmlFor="booking-email">Email</Label>
                <Input id="booking-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} />
              </div>
              <div className="flex flex-col gap-1">
                <Label htmlFor="booking-note">{theme?.note?.label ?? "Note"} (optional)</Label>
                <Input id="booking-note" placeholder={theme?.note?.placeholder} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} />
              </div>
              {data.turnstileSiteKey && !preview && (
                <div className="mt-2 flex min-h-[65px] flex-col justify-center max-[381px]:min-h-[140px]">
                  {submitting ? (
                    <p role="status" className="text-center text-sm text-muted-foreground">Verifying your request…</p>
                  ) : verificationFailed ? (
                    <div role="alert" className="text-center text-sm">
                      Verification expired or couldn’t load.{" "}
                      <button type="button" className="underline" onClick={() => setVerificationFailed(false)}>
                        Retry verification
                      </button>
                    </div>
                  ) : (
                    <TurnstileWidget
                      className="my-0"
                      theme={!themed && document.documentElement.classList.contains("dark") ? "dark" : "light"}
                      siteKey={data.turnstileSiteKey}
                      action="public_booking"
                      onVerify={setTurnstileToken}
                      onError={() => {
                        setTurnstileToken(null);
                        setVerificationFailed(true);
                      }}
                    />
                  )}
                </div>
              )}
              <Button
                className="mt-2"
                onClick={handleSubmit}
                disabled={!!preview || submitting || needsVerification}
              >
                {submitting ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Booking…</>
                ) : (
                  <><CheckCircle className="h-4 w-4 mr-2" />Confirm booking</>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        // Step 1: pick a slot
        <Card>
          <CardContent className="p-6">
            {themed && (
              <div className="bt-times">
                <h2>{hasSlots ? "Choose a time" : "Availability"}</h2>
                <p><Globe size={15} aria-hidden />Times shown in {visitorTz.replaceAll("_", " ")}</p>
                {data.rules.timezone !== visitorTz && <p>Provider time zone is {data.rules.timezone.replaceAll("_", " ")}.</p>}
              </div>
            )}
            {!hasSlots ? (
              <div className="py-8 text-center text-muted-foreground">
                <CalendarX className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
                No open times right now. Please check back later.
              </div>
            ) : theme?.dayPicker ? (
              <DayPicker slotsByDate={data.slotsByDate} day={day} onDay={setDay} onPick={pick} />
            ) : (
              <div className="ap-dates">
                {data.slotsByDate.map((day) => (
                  <div key={day.date}>
                    <h3 className="mb-3 font-semibold text-foreground">{formatDateHeader(day.date)}</h3>
                    <div className="ap-slots">
                      {day.slots.map((slot) => (
                        <Button
                          key={slot.startUtc}
                          variant="outline"
                          size="sm"
                          onClick={() => pick(slot)}
                          className="ap-slot"
                        >
                          {formatSlotTime(slot.startUtc)}
                        </Button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </Shell>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <main className="newsletter-shell ap-public ap-centered">
      <div className="w-full max-w-md">
        <Card><CardContent className="p-8 text-center">{children}</CardContent></Card>
        <ZippFooter />
      </div>
    </main>
  );
}

function Shell({ branding, booking, logo = booking?.logo, children }: { branding: Branding; booking?: BookingData; logo?: LogoDisplay; children: React.ReactNode }) {
  const template = resolveBookingTemplate(booking?.bookingTemplate);
  if (booking && template !== "classic") {
    return (
      <main className="newsletter-shell ap-public bt-page" data-template={template}
        data-color-only={isColorBookingTemplate(template) || undefined} data-day-picker={bookingThemes[template].dayPicker}>
        <div className="bt-layout">
          <BookingHeader theme={template} branding={branding} logo={logo}
            provider={booking.provider.name} minutes={booking.rules.slotLengthMinutes} />
          <div className="bt-body">{children}</div>
        </div>
        <ZippFooter />
      </main>
    );
  }

  return (
    <main className="newsletter-shell ap-public" data-template={template} style={{ "--brand": branding.primaryColor || "#3B82F6" } as React.CSSProperties}>
      <div className="container mx-auto px-4 py-10">
        <div className="max-w-2xl mx-auto">
          <div className="mb-6 flex flex-col items-center gap-2 text-lg font-semibold text-foreground">
            <BookingLogo branding={branding} display={logo} Mark={CalendarDays} fallback="text"
              dark={document.documentElement.classList.contains("dark")} />
          </div>
          {children}
          <ZippFooter />
        </div>
      </div>
    </main>
  );
}
