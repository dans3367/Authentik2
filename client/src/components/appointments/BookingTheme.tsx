import { CalendarDays, Clock, Croissant, GraduationCap, HardHat, Scale, Scissors, ShoppingBag, Sunset } from "lucide-react";
import { isColorBookingTemplate, type BookingTemplate, type ColorBookingTemplate } from "@shared/bookingTemplates";
import { BookingLogo, type LogoBranding, type LogoDisplay } from "./BookingLogo";
import "./booking-theme.css";
import { SkyDrift } from "./SkyDrift";

type PageTheme = Exclude<BookingTemplate, "classic">;
type IllustratedTheme = Exclude<PageTheme, ColorBookingTemplate>;

function Tooth() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M12 4C8 2 4 2 3 7c-.5 3 1 5 2 8s1.5 6 3 6c2 0 1-8 4-8s2 8 4 8c1.5 0 2-3 3-6s2.5-5 2-8c-1-5-5-5-9-3Zm0 0 2 1" />
    </svg>
  );
}

function Hanger() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <path d="M9.5 6.5a2.5 2.5 0 1 1 3.6 2.25Q12 9.3 12 10.5v.5L2 17a1 1 0 0 0 .5 1.9h19A1 1 0 0 0 22 17l-10-6" />
    </svg>
  );
}

interface Theme {
  title?: string;
  Mark: typeof Tooth | typeof Scale;
  /** The banner is dark, so it takes the white logo. */
  dark?: boolean;
  /** Show one day at a time instead of one long list. */
  dayPicker?: boolean;
  note?: { label: string; placeholder: string };
}

const colorTheme = { Mark: CalendarDays, dayPicker: true };
const darkColorTheme = { ...colorTheme, dark: true };

export const bookingThemes: Record<PageTheme, Theme> = {
  mint: colorTheme,
  forest: darkColorTheme,
  apricot: colorTheme,
  saffron: colorTheme,
  rose: colorTheme,
  merlot: darkColorTheme,
  lavender: colorTheme,
  midnight: darkColorTheme,
  drift: { title: "Book a time", Mark: Sunset, dark: true, dayPicker: true },
  dental: {
    title: "Dental visit", Mark: Tooth, dayPicker: true,
    note: { label: "Reason for visit", placeholder: "Check-up, cleaning, toothache…" },
  },
  construction: { title: "Project meeting", Mark: HardHat },
  law: { title: "Legal consultation", Mark: Scale, dark: true },
  bakery: {
    title: "Bakery visit", Mark: Croissant, dayPicker: true,
    note: { label: "How can we help?", placeholder: "Custom cake, large order, tasting…" },
  },
  university: {
    title: "Campus visit", Mark: GraduationCap, dark: true, dayPicker: true,
    note: { label: "What would you like to discuss?", placeholder: "Admissions, courses, financial aid…" },
  },
  retail: {
    title: "Store visit", Mark: ShoppingBag, dayPicker: true,
    note: { label: "What are you looking for?", placeholder: "Personal styling, a fitting, gift ideas…" },
  },
  fashion: {
    title: "Style session", Mark: Hanger, dayPicker: true,
    note: { label: "What are you dressing for?", placeholder: "A wedding, work, a wardrobe refresh…" },
  },
  salon: {
    title: "Salon visit", Mark: Scissors, dark: true, dayPicker: true,
    note: { label: "Which service would you like?", placeholder: "Haircut, color, blowout…" },
  },
};

export function BookingArtwork({ theme, controls = false }: { theme: IllustratedTheme; controls?: boolean }) {
  if (theme === "drift") return <SkyDrift controls={controls} />;
  return <img className="bt-art" src={`/images/booking/${theme}.svg`} alt="" width="480" height="300" />;
}

export function BookingHeader({ theme, branding, logo, provider, minutes, preview = false }: {
  theme: PageTheme;
  branding: LogoBranding;
  logo?: LogoDisplay;
  provider: string;
  minutes: number;
  preview?: boolean;
}) {
  const { title, Mark, dark } = bookingThemes[theme];
  const colorOnly = isColorBookingTemplate(theme);
  return (
    <header className="bt-header">
      <div className="bt-company">
        <BookingLogo branding={branding} display={logo} Mark={Mark} dark={dark} fallback={colorOnly ? "text" : "icon"} />
      </div>
      {colorOnly ? (
        <>
          <h1>Book with {provider}</h1>
          <p className="bt-duration">{minutes} min</p>
        </>
      ) : (
        <>
          <h1>{title}</h1>
          <p className="bt-provider">with {provider}</p>
          <p className="bt-duration"><Clock size={16} aria-hidden />{minutes} min</p>
          <BookingArtwork theme={theme} controls={!preview} />
        </>
      )}
    </header>
  );
}
