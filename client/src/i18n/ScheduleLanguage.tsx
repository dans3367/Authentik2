import type { ReactNode } from "react";
import { I18nextProvider } from "react-i18next";
import { usesBookings } from "@shared/businessTypes";
import i18n from "./index";

// Only scheduling copy differs. i18next falls back to the regular translation
// namespace for everything else, including interpolated names and dates.
export function ScheduleLanguage({ businessType, children }: {
  businessType?: string | null;
  children: ReactNode;
}) {
  return (
    <I18nextProvider i18n={i18n} defaultNS={usesBookings(businessType) ? "bookings" : "translation"}>
      {children}
    </I18nextProvider>
  );
}
