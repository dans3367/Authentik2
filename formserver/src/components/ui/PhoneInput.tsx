import React from 'react';
import {
  AsYouType,
  getCountries,
  getCountryCallingCode,
  getExampleNumber,
  parsePhoneNumberFromString,
  type CountryCode,
} from 'libphonenumber-js';
import examples from 'libphonenumber-js/mobile/examples';

// Same behaviour as client/src/components/ui/phone-input.tsx, with a native <select>
// because the form server has no popover/command components.

const MAX_DIGITS = 15;

const flag = (code: string) =>
  code.toUpperCase().replace(/./g, (ch) => String.fromCodePoint(127397 + ch.charCodeAt(0)));

const SUPPORTED = new Set<string>(getCountries());

function detectCountry(): CountryCode {
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const lang of langs) {
    const region = lang?.split(/[-_]/)[1]?.toUpperCase();
    if (region && SUPPORTED.has(region)) return region as CountryCode;
  }
  return 'US';
}

function countryOptions() {
  let names: Intl.DisplayNames | null = null;
  try {
    names = new Intl.DisplayNames([navigator.language || 'en', 'en'], { type: 'region' });
  } catch {
    names = null;
  }
  return getCountries()
    .map((code) => ({ code, name: names?.of(code) || code, dial: `+${getCountryCallingCode(code)}` }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

const isSignificant = (ch: string) => /\d/.test(ch) || ch === '+';
const countSignificant = (text: string) => [...text].filter(isSignificant).length;
const caretAfter = (text: string, n: number) => {
  if (n <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < text.length; i++) if (isSignificant(text[i]) && ++seen === n) return i + 1;
  return text.length;
};

function format(input: string, country: CountryCode) {
  let digits = 0;
  let cleaned = '';
  for (const ch of input.trim()) {
    if (/\d/.test(ch) && digits < MAX_DIGITS) {
      digits++;
      cleaned += ch;
    } else if (ch === '+' && cleaned === '') cleaned = '+';
  }
  const onlyDigits = cleaned.replace(/\D/g, '');
  if (!onlyDigits) return { display: cleaned === '+' ? '+' : '', value: '', country: undefined };
  const intl = cleaned.startsWith('+');
  const f = intl ? new AsYouType() : new AsYouType(country);
  const display = f.input(cleaned);
  const value = f.getNumber()?.number || (intl ? `+${onlyDigits}` : `+${getCountryCallingCode(country)}${onlyDigits}`);
  return { display, value, country: intl ? f.getCountry() : undefined };
}

function parseStored(stored: string, fallback: CountryCode) {
  if (!stored) return { display: '', country: fallback };
  const parsed = parsePhoneNumberFromString(stored, fallback);
  if (parsed?.country) {
    return { display: new AsYouType(parsed.country).input(parsed.nationalNumber), country: parsed.country };
  }
  const f = format(stored, fallback);
  return { display: f.display || stored, country: f.country || fallback };
}

interface PhoneInputProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  inputClassName?: string;
}

export function PhoneInput({ id, value, onChange, placeholder, required, inputClassName }: PhoneInputProps) {
  const options = React.useMemo(countryOptions, []);
  const initial = React.useMemo(() => parseStored(value, detectCountry()), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [country, setCountry] = React.useState<CountryCode>(initial.country);
  const [display, setDisplay] = React.useState(initial.display);
  const lastEmitted = React.useRef(value);
  const pendingCaret = React.useRef<number | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (value === lastEmitted.current) return;
    lastEmitted.current = value;
    const parsed = parseStored(value, country);
    setDisplay(parsed.display);
    setCountry(parsed.country);
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  React.useLayoutEffect(() => {
    const el = inputRef.current;
    if (pendingCaret.current == null || !el || document.activeElement !== el) return;
    const pos = caretAfter(display, pendingCaret.current);
    pendingCaret.current = null;
    el.setSelectionRange(pos, pos);
  }, [display]);

  const apply = (raw: string, caretSig: number, forCountry: CountryCode = country) => {
    const res = format(raw, forCountry);
    if (res.country && res.country !== forCountry) setCountry(res.country);
    pendingCaret.current = caretSig;
    setDisplay(res.display);
    if (res.value !== lastEmitted.current) {
      lastEmitted.current = res.value;
      onChange(res.value);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const { selectionStart: start, selectionEnd: end } = e.currentTarget;
    if (start == null || start !== end) return;
    if (e.key === 'Backspace' && start > 0 && !isSignificant(display[start - 1])) {
      let i = start - 1;
      while (i >= 0 && !isSignificant(display[i])) i--;
      if (i < 0) return;
      e.preventDefault();
      apply(display.slice(0, i) + display.slice(start), countSignificant(display.slice(0, i)));
    } else if (e.key === 'Delete' && start < display.length && !isSignificant(display[start])) {
      let j = start;
      while (j < display.length && !isSignificant(display[j])) j++;
      if (j >= display.length) return;
      e.preventDefault();
      apply(display.slice(0, j) + display.slice(j + 1), countSignificant(display.slice(0, start)));
    }
  };

  const onCountryChange = (next: CountryCode) => {
    let national = display.replace(/\D/g, '');
    if (display.trim().startsWith('+')) national = parsePhoneNumberFromString(display)?.nationalNumber || '';
    setCountry(next);
    const formatted = national ? new AsYouType(next).input(national) : '';
    apply(formatted, countSignificant(formatted), next);
  };

  let example: string | undefined;
  try {
    example = getExampleNumber(country, examples)?.formatNational();
  } catch {
    example = undefined;
  }

  return (
    <div style={{ display: 'flex', gap: '0.5rem' }}>
      <select
        aria-label="Country calling code"
        value={country}
        onChange={(e) => onCountryChange(e.target.value as CountryCode)}
        className={inputClassName}
        // Options read "flag +code name"; the narrow width shows just flag and code when closed.
        style={{ width: '6.75rem', flexShrink: 0 }}
      >
        {options.map((o) => (
          <option key={o.code} value={o.code}>
            {flag(o.code)} {o.dial} {o.name}
          </option>
        ))}
      </select>
      <input
        ref={inputRef}
        id={id}
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        required={required}
        placeholder={placeholder || example}
        value={display}
        onChange={(e) => {
          const raw = e.target.value;
          const caret = e.target.selectionStart ?? raw.length;
          apply(raw, countSignificant(raw.slice(0, caret)));
        }}
        onKeyDown={onKeyDown}
        className={inputClassName}
        style={{ minWidth: 0, flex: 1 }}
      />
    </div>
  );
}

export default PhoneInput;
