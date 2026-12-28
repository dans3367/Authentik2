import { useState } from "react";
import type { CoverPlacement } from "@shared/cardCover";
import { cardCoverStyle } from "@/lib/cardCoverStyle";
import {
  ArrowUpRight,
  Check,
  CakeSlice,
  Clover,
  Egg,
  Flower2,
  Heart,
  Mail,
  PartyPopper,
  Pencil,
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
  flowers: [Flower2, "#ffbca2"],
  papercut: [CakeSlice, "#70d2a5"],
  starlight: [Sparkles, "#ffda74"],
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

export function CardArtwork({ src, design, placement }: { src?: string | null; design?: string; placement?: CoverPlacement }) {
  const [source, setSource] = useState<{ width: number; height: number }>();
  const [failed, setFailed] = useState<string>();
  return (
    <span className="gc-art" style={placement && src ? { aspectRatio: "2 / 1", background: "white" } : undefined}>
      {src && src !== failed ? (
        <img loading="lazy" src={src} alt="" onError={() => setFailed(src)}
          onLoad={placement && (({ currentTarget }) => setSource({ width: currentTarget.naturalWidth, height: currentTarget.naturalHeight }))}
          style={source && placement ? cardCoverStyle(source, placement) : undefined} />
      ) : (
        <Illustration design={design} />
      )}
    </span>
  );
}

interface ThemeCardProps {
  design: string;
  name: string;
  subtitle: string;
  image?: string | null;
  placement?: CoverPlacement;
  disabled?: boolean;
  onClick: () => void;
}

export function ThemeCard({ design, name, subtitle, image, placement, disabled, onClick }: ThemeCardProps) {
  return (
    <button type="button" disabled={disabled} className="gc-design" onClick={onClick}>
      <CardArtwork design={design} src={image} placement={placement} />
      <span className="gc-caption">
        <span>
          <strong>{name}</strong>
          <small>{subtitle}</small>
        </span>
        <span className="nl-round">
          <Pencil size={16} />
        </span>
      </span>
    </button>
  );
}

interface FeaturedCardProps {
  /** Why this card is singled out, such as "Active". */
  badge: string;
  icon?: LucideIcon;
  label: string;
  design?: string;
  title: string;
  message: string;
  image?: string | null;
  placement?: CoverPlacement;
  sending: boolean;
  /** Shown while automatic sending is on. */
  status: string;
  disabled?: boolean;
  onEdit: () => void;
  onTest?: () => void;
  onSettings: () => void;
}

/** The card that matters most right now, with its copy beside the artwork. */
export function FeaturedCard({
  badge,
  icon: Icon = Check,
  label,
  design,
  title,
  message,
  image,
  placement,
  sending,
  status,
  disabled,
  onEdit,
  onTest,
  onSettings,
}: FeaturedCardProps) {
  const { t } = useTranslation();
  return (
    <section className="gc-feature" aria-label={badge}>
      <CardArtwork design={design} src={image} placement={placement} />
      <div className="gc-feature-body">
        <div className="gc-feature-name">
          <span className="gc-active">
            <Icon size={14} />
            {badge}
          </span>
          {label}
        </div>
        <h2>{title}</h2>
        {message && <p className="gc-feature-message">{message}</p>}
        <p className="gc-sending" data-on={sending}>
          {sending ? status : t("cards.ui.sendingOff")}
          {!sending && (
            <button type="button" onClick={onSettings}>
              {t("cards.ui.openSettings")}
            </button>
          )}
        </p>
        <div className="gc-feature-actions">
          <button type="button" className="nl-btn nl-primary" disabled={disabled} onClick={onEdit}>
            <Pencil size={16} />
            {t("cards.ui.editTheme")}
          </button>
          {onTest && (
            <button type="button" className="nl-btn" onClick={onTest}>
              <Mail size={16} />
              {t("cards.ui.sendTest")}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
