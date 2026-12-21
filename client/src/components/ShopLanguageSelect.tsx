import { useTranslation } from "react-i18next";
import { SUPPORTED_LANGUAGES, contentLanguageSchema, type ContentLanguage } from "@shared/contentLanguages";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function ShopLanguageSelect({ value, onChange }: {
  value?: ContentLanguage | null;
  onChange: (value: ContentLanguage | null) => void;
}) {
  const { t, i18n } = useTranslation();
  const names = new Intl.DisplayNames(i18n.language, { type: "language" });
  return (
    <div className="space-y-2">
      <Label htmlFor="shop-language">{t("shops.form.language")}</Label>
      <Select value={value ?? "inherit"} onValueChange={code => {
        // Radix can emit an empty value when the form resets after loading.
        if (code) onChange(code === "inherit" ? null : contentLanguageSchema.parse(code));
      }}>
        <SelectTrigger id="shop-language" data-testid="select-shop-language" aria-describedby="shop-language-help">
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="ct-pop">
          <SelectItem value="inherit">{t("shops.form.companyLanguage")}</SelectItem>
          {SUPPORTED_LANGUAGES.map(({ code }) => (
            <SelectItem key={code} value={code}>{names.of(code)}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p id="shop-language-help" className="text-xs text-muted-foreground">{t("shops.form.languageHelp")}</p>
    </div>
  );
}
