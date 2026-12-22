import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  Globe,
  Languages,
  Lock,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Store,
  User,
  type LucideIcon,
} from "lucide-react";
import ActivityFeed from "@/components/activity/ActivityFeed";
import { ShopsShell } from "@/components/ShopsShell";
import { usePermissions } from "@/hooks/usePermissions";
import { DAYS, dayName, parseOperatingHours, timeRange, today } from "@/lib/operatingHours";
import { formatPhoneForDisplay } from "@/lib/phone";
import { apiRequest } from "@/lib/queryClient";
import { useShopId, useShopRoutes } from "@/lib/shopRoutes";
import { PanelState } from "@/pages/management-panel-parts";
import type { ShopWithManager } from "@shared/schema";
import { managerName, shopStatus, ShopCategory, ShopLogo, ShopStatus } from "./shop-parts";
import "../management-users.css";
import "../shops.css";

/** Saved addresses are only checked for being a URL, so nothing but web links may open. */
const webLink = (website: string) => (/^https?:\/\//i.test(website) ? website : `https://${website}`);

function Fact({
  icon: Icon,
  label,
  href,
  empty,
  addHref,
  children,
}: {
  icon: LucideIcon;
  label: string;
  href?: string;
  empty?: boolean;
  /** Where to fill it in, for people who can */
  addHref?: string | null;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const external = href?.startsWith("http");
  return (
    <div className="ms-fact">
      <span className="ms-fact-icon">
        <Icon size={17} aria-hidden />
      </span>
      <dt>{label}</dt>
      <dd>
        {empty ? (
          <>
            <span className="ms-missing">{t("shops.notSpecified")}</span>
            {addHref && (
              <Link href={addHref} className="ms-add" aria-label={`${t("shops.add")} · ${label}`}>
                <Plus size={14} aria-hidden />
                {t("shops.add")}
              </Link>
            )}
          </>
        ) : href ? (
          <a href={href} {...(external && { target: "_blank", rel: "noopener noreferrer" })}>
            <span>{children}</span>
            {external && <ArrowUpRight size={15} aria-hidden />}
          </a>
        ) : (
          children
        )}
      </dd>
    </div>
  );
}

function Hours({ value, addHref }: { value?: string | null; addHref: string | null }) {
  const { t, i18n } = useTranslation();
  const hours = parseOperatingHours(value);
  return (
    <section className="ms-box ms-hours" aria-labelledby="ms-hours">
      <h2 id="ms-hours">{t("shops.operatingHours")}</h2>
      {hours === null ? (
        <p className="ms-hours-empty">
          <span className="ms-missing">{t("shops.notSpecified")}</span>
          {addHref && (
            <Link href={addHref} className="ms-add" aria-label={`${t("shops.add")} · ${t("shops.operatingHours")}`}>
              <Plus size={14} aria-hidden />
              {t("shops.add")}
            </Link>
          )}
        </p>
      ) : typeof hours === "string" ? (
        <p>{hours}</p>
      ) : (
        <dl>
          {DAYS.map((day) => {
            const entry = hours[day];
            return (
              <div key={day} data-today={day === today()} data-closed={!entry}>
                <dt>
                  {dayName(day, i18n.language)}
                  {day === today() && <span>{t("shops.today")}</span>}
                </dt>
                <dd>
                  {entry ? timeRange(entry, i18n.language) : t(entry === null ? "shops.closed" : "shops.notSpecified")}
                </dd>
              </div>
            );
          })}
        </dl>
      )}
    </section>
  );
}

function ShopId({ id }: { id: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(id);
    } catch {
      return; // Blocked by the browser; the ID can still be selected by hand
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <dd className="ms-id">
      <code>{id}</code>
      <button type="button" onClick={copy} aria-label={t(copied ? "shops.idCopied" : "shops.copyId")}>
        {copied ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
      </button>
    </dd>
  );
}

function BackLink() {
  const { t } = useTranslation();
  const routes = useShopRoutes();
  return (
    <Link href={routes.list} className="ms-back">
      <ArrowLeft size={16} aria-hidden />
      {t("shops.backToShops")}
    </Link>
  );
}

function ShopDetails({ shop }: { shop: ShopWithManager }) {
  const { t, i18n } = useTranslation();
  const routes = useShopRoutes();
  const { hasPermission } = usePermissions();
  const locked = shopStatus(shop) === "locked";
  const editHref = hasPermission("shops.edit") && !locked ? routes.edit(shop.id) : null;
  const region = [shop.state, shop.zipCode].filter(Boolean).join(" ");
  const address = [shop.address, [shop.city, region].filter(Boolean).join(", ")].filter(Boolean);
  const dateTime = (value: Date | string | null) =>
    value
      ? new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value))
      : "—";

  return (
    <>
      <header className="ms-head">
        <ShopLogo shop={shop} size={64} />
        <div>
          <h1>
            {shop.name}
            {shop.isDefault && <span className="ms-main">{t("shops.mainShop")}</span>}
          </h1>
          <p>
            <ShopCategory shop={shop} />
          </p>
        </div>
        <ShopStatus shop={shop} />
        {editHref && (
          <Link href={editHref} className="nl-btn nl-primary">
            <Pencil size={16} aria-hidden />
            {t("shops.editShop")}
          </Link>
        )}
      </header>
      {locked && (
        <p className="ms-note">
          <Lock size={15} aria-hidden /> {t("shops.lockedNote")}
        </p>
      )}
      <div className="ms-columns">
        <div>
          <section className="ms-box" aria-labelledby="ms-contact">
            <h2 id="ms-contact">{t("shops.contactAndLocation")}</h2>
            <dl className="ms-facts">
              <Fact
                icon={MapPin}
                label={t("shops.address")}
                empty={address.length === 0}
                addHref={editHref}
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  [...address, shop.country].join(", "),
                )}`}
              >
                {[...address, shop.country].map((line, i) => (
                  <span key={i} className="ms-line">
                    {line}
                  </span>
                ))}
              </Fact>
              <Fact
                icon={Phone}
                label={t("shops.phone")}
                empty={!shop.phone}
                addHref={editHref}
                href={`tel:${shop.phone}`}
              >
                {shop.phone && formatPhoneForDisplay(shop.phone)}
              </Fact>
              <Fact
                icon={Mail}
                label={t("shops.email")}
                empty={!shop.email}
                addHref={editHref}
                href={`mailto:${shop.email}`}
              >
                {shop.email}
              </Fact>
              <Fact
                icon={Globe}
                label={t("shops.website")}
                empty={!shop.website}
                addHref={editHref}
                href={webLink(shop.website ?? "")}
              >
                {shop.website?.replace(/^https?:\/\/|\/$/gi, "")}
              </Fact>
              <Fact icon={User} label={t("shops.manager")} empty={!shop.manager} addHref={editHref}>
                {managerName(shop)}
                {shop.manager && managerName(shop) !== shop.manager.email && (
                  <a className="ms-sub" href={`mailto:${shop.manager.email}`}>
                    {shop.manager.email}
                  </a>
                )}
              </Fact>
              <Fact icon={Languages} label={t("shops.form.language")}>
                {shop.language
                  ? new Intl.DisplayNames(i18n.language, { type: "language" }).of(shop.language)
                  : t("shops.form.companyLanguage")}
              </Fact>
            </dl>
          </section>
          {(shop.description || !!shop.tags?.length) && (
            <section className="ms-box" aria-labelledby="ms-about">
              <h2 id="ms-about">{t("shops.about")}</h2>
              {shop.description && <p className="ms-description">{shop.description}</p>}
              {!!shop.tags?.length && (
                <ul className="ms-tags" aria-label={t("shops.tags")}>
                  {shop.tags.map((tag) => (
                    <li key={tag}>{tag}</li>
                  ))}
                </ul>
              )}
            </section>
          )}
          <section className="ms-box ms-activity" aria-labelledby="ms-activity">
            <h2 id="ms-activity">{t("shops.recentActivity")}</h2>
            <ActivityFeed entityType="shop" entityId={shop.id} limit={5} />
          </section>
        </div>
        <div>
          <Hours value={shop.operatingHours} addHref={editHref} />
          <section className="ms-box ms-record" aria-labelledby="ms-record">
            <h2 id="ms-record">{t("shops.shopDetails")}</h2>
            <dl>
              <div>
                <dt>{t("shops.created")}</dt>
                <dd>{dateTime(shop.createdAt)}</dd>
              </div>
              <div>
                <dt>{t("shops.lastUpdated")}</dt>
                <dd>{dateTime(shop.updatedAt)}</dd>
              </div>
              <div>
                <dt>{t("shops.shopId")}</dt>
                <ShopId id={shop.id} />
              </div>
            </dl>
          </section>
        </div>
      </div>
    </>
  );
}

export default function ShopDetailsPage() {
  const { t } = useTranslation();
  const id = useShopId();
  const { data, isLoading, isFetching, error, refetch } = useQuery<{ shop: ShopWithManager | null }>({
    queryKey: ["/api/shops", id],
    queryFn: async () => (await apiRequest("GET", `/api/shops/${id}`)).json(),
    enabled: !!id,
  });

  let content;
  if (data?.shop) {
    content = <ShopDetails key={data.shop.id} shop={data.shop} />;
  } else if (isLoading) {
    content = (
      <div className="ms-loading" aria-busy="true">
        <div className="mp-skeleton" />
        <div className="mp-skeleton" />
      </div>
    );
  } else if (error && (error as { status?: number }).status !== 404) {
    content = (
      <PanelState icon={AlertCircle} tone="warn" title={t("shops.loadError")}>
        <button type="button" className="nl-btn" disabled={isFetching} onClick={() => refetch()}>
          <RefreshCw size={16} className={isFetching ? "animate-spin" : ""} />
          {t("management.plans.retry")}
        </button>
      </PanelState>
    );
  } else {
    content = (
      <PanelState
        icon={Store}
        tone="plain"
        title={t("shops.shopNotFound")}
        description={t("shops.shopNotFoundDescription")}
      />
    );
  }

  return (
    <ShopsShell>
      <div className="mg-shops ms-shops ms-view">
        <BackLink />
        {content}
      </div>
    </ShopsShell>
  );
}
