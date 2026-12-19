import { useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  Check,
  CakeSlice,
  Clover,
  Egg,
  Heart,
  PartyPopper,
  Sparkles,
  Star,
  type LucideIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";

type SummaryItem = {
  label: string;
  value: string | number;
  icon: LucideIcon;
  onClick: () => void;
};

export function CardsOverview({ items }: { items: SummaryItem[] }) {
  const { t } = useTranslation();
  return (
    <div className="nl-summary gc-overview" role="group" aria-label={t("birthdays.settings.overviewTitle")}>
      {items.map(({ label, value, icon: Icon, onClick }) => (
        <section key={label}>
          <button onClick={onClick}>
            <span className="gc-icon">
              <Icon size={21} />
            </span>
            <span>
              {label}
              <strong>{value}</strong>
            </span>
            <ArrowUpRight size={18} />
          </button>
        </section>
      ))}
    </div>
  );
}

const art: Record<string, [LucideIcon, string]> = {
  default: [CakeSlice, "#ffd274"],
  confetti: [PartyPopper, "#ff92ba"],
  "romantic-roses": [Heart, "#ff92ba"],
  "shamrock-charm": [Clover, "#70d2a5"],
  "midnight-sparkles": [Sparkles, "#ffda74"],
  "pastel-eggs": [Egg, "#ffbca2"],
  "stars-and-stripes": [Star, "#a19bfc"],
};

function Illustration({ design }: { design?: string }) {
  const icon = design && art[design];
  const Icon = icon && icon[0];
  return (
    <svg
      aria-hidden
      viewBox="0 0 112 82"
      stroke="#17171c"
      strokeWidth="2.8"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {Icon && icon ? (
        <Icon
          x={21}
          y={5}
          size={70}
          stroke="#17171c"
          fill={icon[1]}
          strokeWidth={1.2}
          transform="rotate(-10 56 40)"
        />
      ) : design === "balloons" ? (
        <g fill="none">
          <path d="M34 48Q33 59 57 72M78 48Q80 60 57 72M55 39Q63 68 55 78" />
          <ellipse cx="34" cy="34" rx="15" ry="20" fill="#ff94ae" transform="rotate(-20 34 34)" />
          <ellipse cx="78" cy="34" rx="15" ry="20" fill="#c69fff" transform="rotate(20 78 34)" />
          <ellipse cx="56" cy="24" rx="17" ry="21" fill="#ffdb63" />
          <path d="M46 21q0-6 5-8m-25 9-2 6m55-6-4 3" stroke="white" />
        </g>
      ) : (
        <g transform="rotate(-9 56 41)">
          <path d="M17 32 53 7q3-2 6 0l36 25v39H17Z" fill="#ffbd66" />
          <rect x="25" y="19" width="62" height="46" rx="5" fill="white" />
          <path d="M56 46C28 28 52 21 56 32 63 20 83 30 56 46Z" fill="#ff94ad" />
          <path d="m17 32 39 26 39-26v36q0 5-5 5H22q-5 0-5-5Z" fill="#ffdb6c" />
          <path d="m19 71 34-23q3-2 6 0l34 23" fill="#ffe79f" />
        </g>
      )}
      <path d="M12 11v11m-6-5h12m85 43v12m-6-6h12M92 7l-4 7m10-1 5-3" stroke="currentColor" />
    </svg>
  );
}

export function CardArtwork({
  src,
  title,
  design,
  children,
}: {
  src?: string | null;
  title: string;
  design?: string;
  children?: ReactNode;
}) {
  const [failed, setFailed] = useState<string>();
  const hasImage = src && src !== failed;
  return (
    <span className="gc-art" data-photo={!!hasImage}>
      {hasImage ? (
        <img loading="lazy" src={src} alt="" onError={() => setFailed(src)} />
      ) : (
        <Illustration design={design} />
      )}
      <span className="gc-greeting">{title}</span>
      {children}
    </span>
  );
}

interface ThemeCardProps {
  design: string;
  name: string;
  title: string;
  image?: string | null;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

export function ThemeCard({ design, name, title, image, active, disabled, onClick }: ThemeCardProps) {
  const { t } = useTranslation();
  return (
    <button type="button" disabled={disabled} className="gc-design" data-active={active} onClick={onClick}>
      <CardArtwork design={design} src={image} title={title}>
        {active && (
          <span className="gc-active">
            <Check size={14} />
            {t("ecards.cards.active")}
          </span>
        )}
      </CardArtwork>
      <span className="gc-caption">
        <strong>{name}</strong>
        <span className="nl-round">
          <ArrowUpRight size={18} />
        </span>
      </span>
    </button>
  );
}
