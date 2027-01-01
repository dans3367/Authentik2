import { useTranslation } from "react-i18next";
import { contactGenders, isContactGender, type ContactGender } from "@shared/contactGender";

interface Props {
  value?: string | null;
  onChange: (value: ContactGender | null) => void;
  disabled?: boolean;
}

export function ContactGenderSelect({ value, onChange, disabled }: Props) {
  const { t } = useTranslation();
  return (
    <label className="block min-w-0 text-sm font-medium">
      {t("contactGender.label")}
      <select name="gender" value={value ?? ""} disabled={disabled}
        className="mt-2 block h-10 w-full rounded-[14px] border border-input bg-background px-3 text-sm font-normal"
        onChange={event => onChange(isContactGender(event.target.value) ? event.target.value : null)}>
        <option value="">{t("contactGender.empty")}</option>
        {value && !isContactGender(value) && <option disabled value={value}>{value}</option>}
        {contactGenders.map(option => <option key={option} value={option}>{t(`contactGender.${option}`)}</option>)}
      </select>
    </label>
  );
}
