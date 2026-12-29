import { useTranslation } from "react-i18next";
import { ageCards, type AgeCard, type AgeCardId } from "@shared/ageCards";
import type { CoverPlacement } from "@shared/cardCover";
import { Switch } from "@/components/ui/switch";
import { ThemeCard } from "./ThemeCard";

interface AgeCardsProps {
  groups: string[];
  pending: boolean;
  onChange: (groups: AgeCardId[]) => void;
  onEdit: (id: AgeCardId) => void;
  coverOf: (card: AgeCard) => { image?: string | null; placement: CoverPlacement };
}

/** Optional designs that replace the active card for customers of certain ages. */
export function AgeCards({ groups, pending, onChange, onEdit, coverOf }: AgeCardsProps) {
  const { t } = useTranslation(undefined, { keyPrefix: "cards.age" });
  const on = groups.length > 0;
  return (
    <section className="gc-ages" aria-labelledby="gc-ages-title">
      <div className="gc-heading">
        <div>
          <h2 id="gc-ages-title">{t("title")}</h2>
          <p>{t("description")}</p>
        </div>
        <Switch
          aria-labelledby="gc-ages-title"
          checked={on}
          disabled={pending}
          onCheckedChange={(checked) => onChange(checked ? ageCards.map(({ id }) => id) : [])}
        />
      </div>
      {on && (
        <>
          <div className="gc-gallery">
            {ageCards.map((card: AgeCard & { id: AgeCardId }) => {
              const { id, minAge, maxAge } = card;
              const used = groups.includes(id);
              return (
                <div key={id} className="gc-age" data-off={!used || undefined}>
                  <ThemeCard
                    design={id}
                    name={t(id)}
                    subtitle={maxAge === undefined ? t("from", { min: minAge }) : t("range", { min: minAge, max: maxAge })}
                    {...coverOf(card)}
                    disabled={pending}
                    onClick={() => onEdit(id)}
                  />
                  <div className="gc-age-use">
                    <label htmlFor={`gc-${id}`}>{t("use")}</label>
                    <Switch
                      id={`gc-${id}`}
                      aria-label={`${t("use")}: ${t(id)}`}
                      checked={used}
                      disabled={pending}
                      onCheckedChange={(checked) => onChange(ageCards
                        .map((option) => option.id)
                        .filter((option) => (option === id ? checked : groups.includes(option))))}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <p className="gc-ages-note">{t("everyoneElse")}</p>
        </>
      )}
    </section>
  );
}
