import * as React from 'react';
import { AsYouType, getCountryCallingCode, getExampleNumber, parsePhoneNumberFromString } from 'libphonenumber-js';
import examples from 'libphonenumber-js/mobile/examples';
import { Check, ChevronDown } from 'lucide-react';

import { cn } from '@/lib/utils';
import {
  type CountryCode,
  countryFlag,
  detectDefaultCountry,
  formatPhoneInput,
  getCountryOptions,
  parseStoredPhone,
} from '@/lib/phone';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';

export interface PhoneInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'defaultValue' | 'onChange' | 'type'> {
  /** Stored value: E.164 (e.g. +14155552671). Legacy local formats are parsed using the default country. */
  value?: string | null;
  defaultValue?: string | null;
  /** Called with the E.164 value ('' when empty, "+<digits>" while still incomplete). */
  onChange?: (value: string) => void;
  /** Country used for numbers typed without "+". Defaults to the browser's region, then US. */
  defaultCountry?: CountryCode;
  /** Show the country picker. Defaults to true. */
  showCountrySelect?: boolean;
  /** Classes for the wrapper. */
  className?: string;
  /** Classes for the text input itself. */
  inputClassName?: string;
  /** Classes for the country picker button. */
  countryButtonClassName?: string;
  /** Classes for the country picker dropdown. */
  popoverClassName?: string;
}

const isSignificant = (ch: string) => /\d/.test(ch) || ch === '+';

const countSignificant = (text: string) => {
  let n = 0;
  for (const ch of text) if (isSignificant(ch)) n++;
  return n;
};

/** Index in `text` right after the n-th significant character. */
const caretAfterSignificant = (text: string, n: number) => {
  if (n <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < text.length; i++) {
    if (isSignificant(text[i]) && ++seen === n) return i + 1;
  }
  return text.length;
};

function examplePlaceholder(country: CountryCode): string | undefined {
  try {
    return getExampleNumber(country, examples)?.formatNational();
  } catch {
    return undefined;
  }
}

export const PhoneInput = React.forwardRef<HTMLInputElement, PhoneInputProps>(
  (
    {
      value,
      defaultValue,
      onChange,
      defaultCountry,
      showCountrySelect = true,
      className,
      inputClassName,
      countryButtonClassName,
      popoverClassName,
      placeholder,
      disabled,
      readOnly,
      onKeyDown,
      name,
      ...inputProps
    },
    forwardedRef,
  ) => {
    const fallbackCountry = React.useMemo(
      () => defaultCountry || detectDefaultCountry(),
      [defaultCountry],
    );
    const isControlled = value !== undefined;

    const initial = React.useMemo(
      () => parseStoredPhone(isControlled ? value : defaultValue, fallbackCountry),
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [],
    );
    const [country, setCountry] = React.useState<CountryCode>(initial.country);
    const [display, setDisplay] = React.useState(initial.display);
    const [open, setOpen] = React.useState(false);

    const inputRef = React.useRef<HTMLInputElement | null>(null);
    const lastEmitted = React.useRef<string>((isControlled ? value : defaultValue) || '');
    const pendingCaret = React.useRef<number | null>(null);
    // E.164 value submitted with native forms (the visible input only holds the national part).
    const [submitValue, setSubmitValue] = React.useState(lastEmitted.current);

    const setRefs = React.useCallback(
      (node: HTMLInputElement | null) => {
        inputRef.current = node;
        if (typeof forwardedRef === 'function') forwardedRef(node);
        else if (forwardedRef) forwardedRef.current = node;
      },
      [forwardedRef],
    );

    // Sync when the parent changes the value (e.g. form reset after data loads).
    React.useEffect(() => {
      if (!isControlled) return;
      const next = value || '';
      if (next === lastEmitted.current) return;
      lastEmitted.current = next;
      setSubmitValue(next);
      const parsed = parseStoredPhone(next, country || fallbackCountry);
      setDisplay(parsed.display);
      setCountry(parsed.country);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [value]);

    // Keep the caret next to the digit the user was editing after reformatting.
    React.useLayoutEffect(() => {
      const el = inputRef.current;
      if (pendingCaret.current == null || !el || document.activeElement !== el) return;
      const pos = caretAfterSignificant(display, pendingCaret.current);
      pendingCaret.current = null;
      el.setSelectionRange(pos, pos);
    }, [display]);

    const apply = (raw: string, caretSignificant: number, forCountry: CountryCode = country) => {
      const result = formatPhoneInput(raw, forCountry);
      if (result.country && result.country !== forCountry) setCountry(result.country);
      pendingCaret.current = caretSignificant;
      setDisplay(result.display);
      if (result.value !== lastEmitted.current) {
        lastEmitted.current = result.value;
        setSubmitValue(result.value);
        onChange?.(result.value);
      }
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.value;
      const caret = e.target.selectionStart ?? raw.length;
      apply(raw, countSignificant(raw.slice(0, caret)));
    };

    // Backspace/Delete next to a formatting character removes the neighbouring digit instead,
    // otherwise the formatter would put the character straight back.
    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      onKeyDown?.(e);
      if (e.defaultPrevented || readOnly || disabled) return;
      const el = e.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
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

    const handleCountrySelect = (next: CountryCode) => {
      setOpen(false);
      if (next === country) return;
      // Keep the national digits, re-read them for the new country.
      let national = display.replace(/\D/g, '');
      if (display.trim().startsWith('+')) {
        national = parsePhoneNumberFromString(display)?.nationalNumber || '';
      }
      setCountry(next);
      const formatted = national ? new AsYouType(next).input(national) : '';
      apply(formatted, countSignificant(formatted), next);
      requestAnimationFrame(() => inputRef.current?.focus());
    };

    const options = React.useMemo(() => getCountryOptions(), []);
    const dialCode = `+${getCountryCallingCode(country)}`;
    const resolvedPlaceholder = placeholder ?? examplePlaceholder(country);

    return (
      <div className={cn('phone-input flex w-full items-stretch', className)}>
        {showCountrySelect && (
          <Popover open={open} onOpenChange={setOpen} modal>
            <PopoverTrigger asChild>
              <button
                type="button"
                disabled={disabled || readOnly}
                aria-label={`Country: ${options.find((o) => o.code === country)?.name ?? country} (${dialCode})`}
                className={cn(
                  'flex h-10 shrink-0 items-center gap-1 rounded-l-md border border-r-0 border-input bg-background px-2.5 text-sm text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
                  countryButtonClassName,
                  'rounded-r-none',
                )}
                data-testid="phone-country-select"
              >
                <span className="text-base leading-none" aria-hidden>
                  {countryFlag(country)}
                </span>
                <span className="tabular-nums text-muted-foreground">{dialCode}</span>
                <ChevronDown className="h-3.5 w-3.5 opacity-50" aria-hidden />
              </button>
            </PopoverTrigger>
            {/* z-[20001]: app dialogs sit at z-[20000], and this picker is used inside them. */}
            <PopoverContent className={cn('z-[20001] w-72 p-0', popoverClassName)} align="start">
              <Command>
                <CommandInput placeholder="Search country or code…" />
                <CommandList className="max-h-64">
                  <CommandEmpty>No country found.</CommandEmpty>
                  <CommandGroup>
                    {options.map((opt) => (
                      <CommandItem
                        key={opt.code}
                        value={`${opt.name} ${opt.code} ${opt.dialCode}`}
                        onSelect={() => handleCountrySelect(opt.code)}
                        className="gap-2"
                      >
                        <span className="text-base leading-none" aria-hidden>
                          {opt.flag}
                        </span>
                        <span className="flex-1 truncate">{opt.name}</span>
                        <span className="tabular-nums text-xs text-muted-foreground">{opt.dialCode}</span>
                        <Check
                          className={cn('h-4 w-4', opt.code === country ? 'opacity-100' : 'opacity-0')}
                          aria-hidden
                        />
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        )}
        {name && <input type="hidden" name={name} value={submitValue} />}
        <input
          {...inputProps}
          ref={setRefs}
          type="tel"
          inputMode="tel"
          autoComplete={inputProps.autoComplete ?? 'tel'}
          value={display}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder={resolvedPlaceholder}
          disabled={disabled}
          readOnly={readOnly}
          className={cn(
            'flex h-10 w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-base ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
            inputClassName,
            // Applied last so caller classes can't round the side joined to the country button.
            showCountrySelect && 'rounded-l-none',
          )}
        />
      </div>
    );
  },
);
PhoneInput.displayName = 'PhoneInput';

export default PhoneInput;
