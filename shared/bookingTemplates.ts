import { normalizeBusinessType } from "./businessTypes";

// Stable IDs shared by the provider settings and the public booking page.
export const ILLUSTRATED_BOOKING_TEMPLATES = ["classic", "dental", "construction", "law", "bakery", "university", "retail", "fashion", "salon", "drift"] as const;
export const COLOR_BOOKING_TEMPLATES = ["mint", "forest", "apricot", "saffron", "rose", "merlot", "lavender", "midnight"] as const;
export const BOOKING_TEMPLATES = [...ILLUSTRATED_BOOKING_TEMPLATES, ...COLOR_BOOKING_TEMPLATES] as const;
export type ColorBookingTemplate = (typeof COLOR_BOOKING_TEMPLATES)[number];
export type BookingTemplate = (typeof BOOKING_TEMPLATES)[number];
export const DEFAULT_BOOKING_TEMPLATE = "classic";

export function isColorBookingTemplate(id: BookingTemplate): id is ColorBookingTemplate {
  return COLOR_BOOKING_TEMPLATES.some(color => color === id);
}

// How the company is shown on the booking page.
export const BOOKING_LOGO_STYLES = ["logo", "logo-only", "icon", "initials", "text"] as const;
export type BookingLogoStyle = (typeof BOOKING_LOGO_STYLES)[number];
export const BOOKING_LOGO_SIZES = ["small", "medium", "large", "extra-large"] as const;
export type BookingLogoSize = (typeof BOOKING_LOGO_SIZES)[number];
/** "auto" adds a background only where the logo needs one. Otherwise "transparent" or #rrggbb. */
export const BOOKING_LOGO_BACKGROUND = /^(auto|transparent|#[0-9a-f]{6})$/i;

export function resolveBookingTemplate(value: unknown): BookingTemplate {
  return BOOKING_TEMPLATES.find(id => id === value) ?? DEFAULT_BOOKING_TEMPLATE;
}

// A suggestion in Management only. The provider always picks their public design.
export function suggestedBookingTemplate(businessType?: string | null): BookingTemplate | undefined {
  const type = normalizeBusinessType(businessType ?? "");
  if (/\b(dentist|dental|dentistry|orthodontist|dentista|odontologia)\b/.test(type)) return "dental";
  if (/\b(construction|general contractor|home builder|constructora|construccion|contratista)\b/.test(type)) return "construction";
  if (/\b(law firm|law office|lawyer|attorney|abogados?)\b/.test(type)) return "law";
  if (/\b(bakery|bakeries|bread shop|donut shop|cookie shop|panaderia|pasteleria)\b/.test(type)) return "bakery";
  if (/\b(university|college|universidad)\b/.test(type)) return "university";
  if (/\b(hair salon|hair studio|hairdresser|hair ?stylist|beauty salon|barber ?shop|peluqueria|salon de belleza|barberia)\b/.test(type)) return "salon";
  // Match clothing boutiques before the more general retail category.
  if (/\b(fashion|clothing|apparel|bridal|tailor|tailoring|dressmaker|personal stylist|wardrobe stylist|moda|ropa|sastreria|modista|novias)\b/.test(type)) return "fashion";
  if (/\b(retail|boutique|bookstore|(?<!online )store|(gift|toy|jewelry|bridal|farm) shop|tienda)\b/.test(type)) return "retail";
}
