import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { AudienceHeader } from "@/components/Audience";
import { useShopRoutes } from "@/lib/shopRoutes";
import "@/pages/management-users.css";

function Storefront() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 96 72"
      strokeWidth="2.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      <g stroke="#17171d" transform="rotate(-7 46 38)">
        <rect x="20" y="30" width="54" height="36" rx="5" fill="#fff8ec" />
        <rect x="27" y="42" width="15" height="24" rx="3" fill="#a8edbf" />
        <rect x="49" y="40" width="18" height="13" rx="3" fill="#b9d8ff" />
        <path d="M16 30 23 12h48l7 18Z" fill="#ff9cbc" />
        <path d="M34 12 32 30m15-18v18m13-18 2 18" />
        <path d="M16 30q4.5 6 9 0 4.5 6 9 0 4.5 6 9 0 4.5 6 9 0 4.5 6 9 0 4.5 6 9 0 4.5 6 9 0" fill="#c7b2ff" />
        <circle cx="38" cy="55" r="1.4" fill="#17171d" />
      </g>
      <path stroke="currentColor" d="M9 13v11M3.5 18.5h11M84 8l2-6m4 13 6-3M6 55l6-3" />
      <path stroke="#17171d" d="m83 42 3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#ffda62" />
    </svg>
  );
}

function TagBundle() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 96 72"
      strokeWidth="2.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      <g stroke="#17171d">
        <path d="M30 14h24l24 24-22 22-26-26Z" transform="rotate(14 54 37)" fill="#a8edbf" />
        <path d="M22 12h26l25 25-23 23-28-28Z" fill="#c7b2ff" />
        <circle cx="34" cy="24" r="5" fill="#fff8ec" />
        <path d="M44 38l10 10m-15-5 7 7" />
      </g>
      <path stroke="currentColor" d="M9 13v11M3.5 18.5h11M82 9l3-6m3 14 7-3M8 55l6-3" />
      <path stroke="#17171d" d="m81 44 3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#ffda62" />
    </svg>
  );
}

/**
 * The Tasky page frame for the standalone /shops routes: date line, shop
 * selector and large title, with the page's own actions on the right. Inside
 * /management the Shops tab already sits under the Management header, so
 * there the children render as they are.
 */
export function ShopsShell({
  title,
  icon = "store",
  actions,
  children,
}: {
  title?: string;
  icon?: "store" | "tags";
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const { embedded } = useShopRoutes();
  if (embedded) return <>{children}</>;
  return (
    <div className="nl-width nl-page shops-page" lang={i18n.language}>
      <AudienceHeader
        title={title ?? t("shops.title")}
        illustration={icon === "tags" ? <TagBundle /> : <Storefront />}
      >
        {actions && <div className="nl-actions">{actions}</div>}
      </AudienceHeader>
      {children}
    </div>
  );
}
