import { useTranslation } from "react-i18next";
import { ageCards, type AgeCard, type AgeCardId } from "@shared/ageCards";
import type { CoverPlacement } from "@shared/cardCover";
import { Switch } from "@/components/ui/switch";
import { ThemeCard } from "./ThemeCard";

interface AgeCardsProps {
  enabled: boolean;
  groups: string[];
  pending: boolean;
  onChange: (groups: AgeCardId[]) => void;
  onEdit: (id: AgeCardId) => void;
  coverOf: (card: AgeCard) => { design: string; image?: string | null; placement: CoverPlacement };
}

/** Optional designs that replace the active card for customers of certain ages. */
export function AgeCards({ enabled, groups, pending, onChange, onEdit, coverOf }: AgeCardsProps) {
  const { t } = useTranslation(undefined, { keyPrefix: "cards.age" });
  return (
    <section className="gc-ages" aria-labelledby="gc-ages-title">
      <div className="gc-heading">
        <div>
          <h2 id="gc-ages-title">{t("title")}</h2>
          <p>{t("description")}</p>
        </div>
        <Switch
          aria-labelledby="gc-ages-title"
          checked={enabled}
          disabled={pending}
          onCheckedChange={(checked) => onChange(checked ? ageCards.map(({ id }) => id) : [])}
        />
      </div>
      {enabled && (
        <>
          <div className="gc-gallery">
            {ageCards.map((card: AgeCard & { id: AgeCardId }) => {
              const { id, minAge, maxAge } = card;
              const range = maxAge === undefined ? t("from", { min: minAge }) : t("range", { min: minAge, max: maxAge });
              return (
                <div key={id} className="gc-age">
                  <ThemeCard
                    name={t(id)}
                    subtitle={groups.includes(id) ? range : t("defaultRange", { range })}
                    {...coverOf(card)}
                    disabled={pending}
                    onClick={() => onEdit(id)}
                  />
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
