import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Combobox, ComboboxButton, ComboboxInput, ComboboxOption, ComboboxOptions } from "@headlessui/react";
import { businessTypeLimit } from "@shared/companySchemas";
import { businessGroups, normalizeBusinessType, usesBookings } from "@shared/businessTypes";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ChevronDown, Store } from "lucide-react";

interface Props {
  value: string;
  onChange: (value: string) => void;
  error?: string;
  required?: boolean;
  showSchedule?: boolean;
}

export function BusinessTypeField({ value, onChange, error, required = true, showSchedule = true }: Props) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const search = normalizeBusinessType(query);
  const groups = businessGroups.map(group => ({
    ...group,
    types: !search || normalizeBusinessType(group.name).includes(search)
      ? group.types
      : group.types.filter(type => normalizeBusinessType(type).includes(search)),
  })).filter(group => group.types.length);

  return <>
    <Label htmlFor="business-type" className="flex items-center gap-2">
      <Store className="h-3.5 w-3.5" aria-hidden />
      {t("businessType.label")}
    </Label>
    <Combobox value={value} onChange={type => onChange(type ?? "")} onClose={() => setQuery("")} immediate>
      <div className="relative">
        <ComboboxInput
          as={Input}
          id="business-type"
          data-testid="input-business-type"
          className="pr-10"
          placeholder={t("businessType.placeholder")}
          autoComplete="off"
          onChange={event => {
            setQuery(event.target.value);
            onChange(event.target.value);
          }}
          maxLength={businessTypeLimit}
          required={required}
          aria-invalid={!!error || undefined}
          aria-describedby={error ? "business-type-error" : "business-type-hint"}
        />
        <ComboboxButton type="button" aria-label={t("businessType.browse")} className="absolute inset-y-0 right-0 px-3 text-muted-foreground">
          <ChevronDown className="h-4 w-4" />
        </ComboboxButton>
        <ComboboxOptions modal={false} className="absolute z-50 mt-1 max-h-60 w-full overflow-y-auto overscroll-contain rounded-xl border bg-popover p-1 text-sm text-popover-foreground shadow-lg">
          {groups.map(group => (
            <div key={group.name}>
              <div className="px-3 pb-1 pt-2 text-xs font-semibold text-muted-foreground">{group.name}</div>
              {group.types.map(type => (
                <ComboboxOption key={type} value={type} className="cursor-pointer rounded-lg px-3 py-2 data-[focus]:bg-accent data-[focus]:text-accent-foreground data-[selected]:font-semibold">
                  {type}
                </ComboboxOption>
              ))}
            </div>
          ))}
          {!groups.length && <ComboboxOption value={query.trim()} className="cursor-pointer break-words rounded-lg px-3 py-2 data-[focus]:bg-accent">
            {t("businessType.custom", { type: query.trim() })}
          </ComboboxOption>}
        </ComboboxOptions>
      </div>
    </Combobox>
    {error
      ? <p id="business-type-error" className="ob-error text-sm text-red-500" role="alert">{error}</p>
      : <p id="business-type-hint" aria-live="polite" className="ob-hint text-sm text-muted-foreground">
          {showSchedule && value.trim()
            ? t("businessType.menuPreview", {
                label: t("navigation.reminders", { ns: usesBookings(value) ? "bookings" : "translation" }),
              })
            : t("businessType.hint")}
        </p>}
  </>;
}
