import {
  AsYouType,
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  isValidPhoneNumber,
  type CountryCode,
} from 'libphonenumber-js';

export type { CountryCode };

/** E.164 allows at most 15 digits (country code included). */
export const MAX_PHONE_DIGITS = 15;

export interface CountryOption {
  code: CountryCode;
  name: string;
  dialCode: string;
  flag: string;
}

/** Regional-indicator emoji flag for an ISO 3166-1 alpha-2 code. */
export function countryFlag(code: string): string {
  return code
    .toUpperCase()
    .replace(/./g, (ch) => String.fromCodePoint(127397 + ch.charCodeAt(0)));
}

let cachedOptions: { locale: string; options: CountryOption[] } | null = null;

/** All countries supported by libphonenumber, sorted by localized name. */
export function getCountryOptions(locale?: string): CountryOption[] {
  const lang = locale || (typeof navigator !== 'undefined' ? navigator.language : 'en') || 'en';
  if (cachedOptions?.locale === lang) return cachedOptions.options;

  let displayNames: Intl.DisplayNames | null = null;
  try {
    displayNames = new Intl.DisplayNames([lang, 'en'], { type: 'region' });
  } catch {
    displayNames = null;
  }

  const options = getCountries()
    .map((code) => ({
      code,
      name: displayNames?.of(code) || code,
      dialCode: `+${getCountryCallingCode(code)}`,
      flag: countryFlag(code),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, lang));

  cachedOptions = { locale: lang, options };
  return options;
}

const SUPPORTED = new Set<string>(getCountries());

export function isSupportedCountry(code: string | null | undefined): code is CountryCode {
  return !!code && SUPPORTED.has(code.toUpperCase());
}

/** Best guess at the user's country from the browser locale, falling back to US. */
export function detectDefaultCountry(fallback: CountryCode = 'US'): CountryCode {
  if (typeof navigator === 'undefined') return fallback;
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const lang of langs) {
    const region = lang?.split(/[-_]/)[1]?.toUpperCase();
    if (isSupportedCountry(region)) return region;
  }
  return fallback;
}

export interface FormattedPhone {
  /** Text to show in the input. */
  display: string;
  /** E.164 value (e.g. +14155552671), a partial "+<digits>" while incomplete, or '' when empty. */
  value: string;
  /** Country detected from an international (+) entry, if any. */
  country?: CountryCode;
}

function limitDigits(input: string): string {
  let count = 0;
  let out = '';
  for (const ch of input) {
    if (/\d/.test(ch)) {
      if (count >= MAX_PHONE_DIGITS) continue;
      count++;
      out += ch;
    } else if (ch === '+' && out.length === 0) {
      out += ch;
    }
  }
  return out;
}

/**
 * Format what the user typed. Input starting with "+" is treated as an international
 * number (and its country detected); anything else is a national number for `country`.
 */
export function formatPhoneInput(input: string, country: CountryCode): FormattedPhone {
  const cleaned = limitDigits(input.trim());
  const digits = cleaned.replace(/\D/g, '');
  if (!digits) return { display: cleaned === '+' ? '+' : '', value: '' };

  if (cleaned.startsWith('+')) {
    const formatter = new AsYouType();
    const display = formatter.input(cleaned);
    const number = formatter.getNumber();
    return {
      display,
      value: number?.number || `+${digits}`,
      country: formatter.getCountry() || undefined,
    };
  }

  const formatter = new AsYouType(country);
  const display = formatter.input(cleaned);
  const number = formatter.getNumber();
  return {
    display,
    value: number?.number || `+${getCountryCallingCode(country)}${digits}`,
  };
}

/**
 * Turn a stored value (E.164, or a legacy local string such as "(555) 123-4567")
 * into what the input should show plus the country to select.
 */
export function parseStoredPhone(
  stored: string | null | undefined,
  fallbackCountry: CountryCode,
): { display: string; country: CountryCode } {
  const raw = (stored || '').trim();
  if (!raw) return { display: '', country: fallbackCountry };

  const parsed = parsePhoneNumberFromString(raw, fallbackCountry);
  if (parsed?.country) {
    return {
      display: new AsYouType(parsed.country).input(parsed.nationalNumber),
      country: parsed.country,
    };
  }

  // Unknown country (or not yet a complete number): keep it as typed, formatted if possible.
  const formatted = formatPhoneInput(raw, fallbackCountry);
  return { display: formatted.display || raw, country: formatted.country || fallbackCountry };
}

/** Human-readable international format for read-only display. Falls back to the raw value. */
export function formatPhoneForDisplay(
  stored: string | null | undefined,
  defaultCountry?: CountryCode,
): string {
  const raw = (stored || '').trim();
  if (!raw) return '';
  const parsed = parsePhoneNumberFromString(raw, defaultCountry || detectDefaultCountry());
  return parsed?.isPossible() ? parsed.formatInternational() : raw;
}

/** E.164 for a stored value, or null when it cannot be parsed. Useful for tel: links. */
export function toE164(stored: string | null | undefined, defaultCountry?: CountryCode): string | null {
  const raw = (stored || '').trim();
  if (!raw) return null;
  const parsed = parsePhoneNumberFromString(raw, defaultCountry || detectDefaultCountry());
  return parsed?.number || null;
}

export function isValidPhone(value: string | null | undefined, defaultCountry?: CountryCode): boolean {
  if (!value) return false;
  try {
    return isValidPhoneNumber(value, defaultCountry || detectDefaultCountry());
  } catch {
    return false;
  }
}

/** Map a country name ("United States", "Deutschland") or ISO code ("US") to a supported country code. */
export function countryCodeFromName(name: string | null | undefined): CountryCode | undefined {
  const input = (name || '').trim();
  if (!input) return undefined;
  if (input.length === 2 && isSupportedCountry(input)) return input.toUpperCase() as CountryCode;
  const needle = input.toLowerCase();
  const aliases: Record<string, CountryCode> = {
    usa: 'US', 'united states of america': 'US', america: 'US',
    uk: 'GB', 'great britain': 'GB', england: 'GB', scotland: 'GB', wales: 'GB',
    uae: 'AE',
  };
  if (aliases[needle]) return aliases[needle];
  const locales = ['en', typeof navigator !== 'undefined' ? navigator.language : 'en'];
  for (const locale of locales) {
    const match = getCountryOptions(locale).find((o) => o.name.toLowerCase() === needle);
    if (match) return match.code;
  }
  return undefined;
}
