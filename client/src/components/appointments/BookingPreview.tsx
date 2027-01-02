import { CalendarDays } from "lucide-react";
import { isColorBookingTemplate, type BookingTemplate } from "@shared/bookingTemplates";
import { BookingHeader, bookingThemes } from "./BookingTheme";
import { BookingLogo, type LogoBranding, type LogoDisplay } from "./BookingLogo";
import { CalendarIllustration } from "./CalendarIllustration";
import "@/pages/appointment-public.css";
import "./booking-preview.css";

function upcomingDays(count: number) {
  return Array.from({ length: count }, (_, index) => {
    const date = new Date();
    date.setHours(9, 0, 0, 0);
    date.setDate(date.getDate() + index + 1);
    return date;
  });
}

/**
 * A small, decorative copy of the public booking page with sample times. It uses
 * the real header, and the public page's own English text.
 */
export function BookingPreview({ template, branding, logo, provider, minutes }: {
  template: BookingTemplate;
  branding: LogoBranding;
  logo: LogoDisplay;
  provider: string;
  minutes: number;
}) {
  const days = upcomingDays(5);
  const dayPicker = template !== "classic" && bookingThemes[template].dayPicker;
  const times = Array.from({ length: 6 }, (_, index) => {
    const time = new Date(days[0]);
    time.setMinutes(index * minutes);
    return time.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  });

  return (
    <div className="bk-preview" aria-hidden="true" data-template={template}>
      {template === "classic" ? (
        <div className="ap-public bk-preview-head">
          <BookingLogo branding={branding} display={logo} Mark={CalendarDays} fallback="text"
            dark={document.documentElement.classList.contains("dark")} />
          <h1>Book with {provider} <CalendarIllustration /></h1>
          <p>{minutes} min</p>
        </div>
      ) : (
        <div className="ap-public bt-page bk-preview-head" data-template={template}
          data-color-only={isColorBookingTemplate(template) || undefined} data-day-picker={dayPicker}>
          <BookingHeader preview theme={template} branding={branding} logo={logo} provider={provider} minutes={minutes} />
        </div>
      )}
      <div className="bk-preview-body">
        {template !== "classic" && <strong>Choose a time</strong>}
        {dayPicker ? (
          <div className="bk-preview-days">
            {days.map((date, index) => (
              <span key={index} data-selected={index === 0 || undefined}>
                {date.toLocaleDateString([], { weekday: "short" })}
                <b>{date.getDate()}</b>
              </span>
            ))}
          </div>
        ) : (
          <p>{days[0].toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}</p>
        )}
        <div className="bk-preview-times">
          {times.map((time, index) => <span key={index}>{time}</span>)}
        </div>
      </div>
    </div>
  );
}
