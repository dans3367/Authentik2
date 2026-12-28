import { includedShops, lightPlanPageBlock } from "@shared/planFeatures";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { SubscriptionPlan } from "@shared/schema";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  Contact,
  Crown,
  FileText,
  HardDrive,
  Infinity,
  ListChecks,
  Mail,
  Megaphone,
  Newspaper,
  ShieldAlert,
  Store,
  Tag,
  Users,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";
import { useManagementAccess } from "@/hooks/useManagementAccess";
import { useTenantPlan } from "@/hooks/useTenantPlan";
import { apiRequest } from "@/lib/queryClient";

const slotMetrics = [
  { key: "shops", icon: Store, label: "shops", color: "green" },
  { key: "users", icon: Users, label: "teamMembers", color: "lilac" },
] as const;

// Lists and campaigns have no page of their own to open.
const resources = [
  { key: "contacts", icon: Contact, color: "blue", href: "/contacts" },
  { key: "lists", icon: ListChecks, color: "green", href: null },
  { key: "forms", icon: FileText, color: "lilac", href: "/forms" },
  { key: "newsletters", icon: Newspaper, color: "peach", href: "/newsletter" },
  { key: "campaigns", icon: Megaphone, color: "pink", href: null },
  { key: "appointments", icon: CalendarDays, color: "yellow", href: "/appointments" },
  { key: "tags", icon: Tag, color: "blue", href: "/management?tab=tags" },
] as const;

const SUBSCRIPTION_PAGE = "/company?tab=subscription";
const DAY = 24 * 60 * 60 * 1000;
// Up to this many shops or users are drawn as one block each
const MAX_BLOCKS = 12;

interface UsageItem {
  current: number;
  limit: number | null;
}

interface EmailUsageItem extends UsageItem {
  // The month the limit covers, which on yearly plans is shorter than the billing period
  periodStart: string;
  periodEnd: string;
}

interface AccountUsageData {
  subscription: {
    planId: string | null;
    planName: string;
    isYearly: boolean;
    status: string;
    currentPeriodStart: string;
    currentPeriodEnd: string;
  };
  usage: Record<(typeof slotMetrics | typeof resources)[number]["key"], UsageItem> & {
    emails: EmailUsageItem;
  };
}

export function useAccountUsage(enabled: boolean) {
  return useQuery<AccountUsageData>({
    queryKey: ["/api/account-usage"],
    refetchInterval: 60000,
    enabled,
  });
}

type UsageLevel = "near" | "full" | undefined;

function usageLevel({ current, limit }: UsageItem): UsageLevel {
  if (limit === null) return undefined;
  if (current >= limit) return "full";
  return current >= limit * 0.8 ? "near" : undefined;
}

// The numbers beside it say the same, so screen readers skip the bar.
export function UsageMeter({ current, limit, blocks }: { current: number; limit: number; blocks?: boolean }) {
  if (blocks && limit <= MAX_BLOCKS) {
    return (
      <div className="mg-meter" data-blocks aria-hidden>
        {Array.from({ length: limit }, (_, i) => (
          <span key={i} data-used={i < current} />
        ))}
      </div>
    );
  }
  const ratio = limit > 0 ? Math.min(current / limit, 1) : 1;
  return (
    <div className="mg-meter" aria-hidden>
      {ratio > 0 && <span data-used="true" style={{ width: `${ratio * 100}%` }} />}
    </div>
  );
}

function UsageValue({ current, limit }: UsageItem) {
  const { t, i18n } = useTranslation();
  return (
    <div className="mg-value">
      <strong>{current.toLocaleString(i18n.language)}</strong>
      <span>
        / {limit === null ? t("management.accountUsage.unlimited") : limit.toLocaleString(i18n.language)}
      </span>
    </div>
  );
}

function UpgradeLink() {
  const { t } = useTranslation();
  return (
    <Link href={SUBSCRIPTION_PAGE} className="mg-link">
      {t("management.accountUsage.upgrade")} <ArrowUpRight size={15} aria-hidden />
    </Link>
  );
}

function EmailUsage({ item, canManagePlan }: { item: EmailUsageItem; canManagePlan: boolean }) {
  const { t, i18n } = useTranslation();
  const { current, limit } = item;
  const level = usageLevel(item);
  const number = (value: number) =>
    value.toLocaleString(i18n.language, { maximumFractionDigits: value < 10 ? 1 : 0 });
  const now = Date.now();
  const end = new Date(item.periodEnd);
  // Whole calendar days, so it agrees with the date shown beside it
  const daysLeft = Math.round((new Date(end).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / DAY);
  const daysUsed = Math.max(1, Math.ceil((now - new Date(item.periodStart).getTime()) / DAY));
  const stats = [
    ...(limit === null
      ? []
      : [{ label: "left", value: number(Math.max(0, limit - current)), detail: null }]),
    { label: "dailyAverage", value: number(current / daysUsed), detail: null },
    {
      label: "resets",
      value: end.toLocaleDateString(i18n.language, { month: "short", day: "numeric" }),
      detail:
        daysLeft >= 0
          ? new Intl.RelativeTimeFormat(i18n.language, { numeric: "auto" }).format(daysLeft, "day")
          : null,
    },
  ];

  return (
    <li className="mg-metric mg-emails" data-level={level}>
      <div className="mg-metric-head">
        <span className="mg-icon">
          <Mail size={19} />
        </span>
        <h3>{t("management.accountUsage.emailsSent")}</h3>
        {level && (
          <span className="mg-alert">
            <AlertCircle size={15} aria-hidden /> {t(`management.accountUsage.${level}`)}
          </span>
        )}
        {level && canManagePlan && <UpgradeLink />}
      </div>
      <div className="mg-reading">
        <UsageValue current={current} limit={limit} />
        {limit !== null && limit > 0 && (
          <span className="mg-percent">
            {Math.min(current / limit, 1).toLocaleString(i18n.language, {
              style: "percent",
              maximumFractionDigits: 1,
            })}
          </span>
        )}
      </div>
      {limit !== null && <UsageMeter current={current} limit={limit} />}
      <dl className="mg-stats">
        {stats.map(({ label, value, detail }) => (
          <div key={label}>
            <dt>{t(`management.accountUsage.${label}`)}</dt>
            <dd>
              {value} {detail && <span>{detail}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </li>
  );
}

function SlotUsage({
  metric,
  item,
  canOpen,
  canManagePlan,
}: {
  metric: (typeof slotMetrics)[number];
  item: UsageItem;
  canOpen: boolean;
  canManagePlan: boolean;
}) {
  const { t, i18n } = useTranslation();
  const { key, label, icon: Icon, color } = metric;
  const { current, limit } = item;
  const level = usageLevel(item);
  const remaining = limit === null ? null : Math.max(0, limit - current);
  // One shop and one user is all some plans include, so using it is no warning.
  const alert = limit !== null && limit > 1 ? level : undefined;

  return (
    <li className="mg-metric" style={{ background: `var(--${color})` }} data-level={alert}>
      <div className="mg-metric-head">
        <span className="mg-icon">
          <Icon size={19} />
        </span>
        <h3>{t(`management.accountUsage.${label}`)}</h3>
      </div>
      <UsageValue current={current} limit={limit} />
      {limit !== null && <UsageMeter current={current} limit={limit} blocks />}
      <div className="mg-metric-foot">
        {remaining !== null && (
          <p>
            {alert && <AlertCircle size={15} aria-hidden />}
            {remaining === 0
              ? t("management.accountUsage.full")
              : t("management.accountUsage.remaining", {
                  count: remaining,
                  amount: remaining.toLocaleString(i18n.language),
                })}
          </p>
        )}
        {level === "full" && canManagePlan ? (
          <UpgradeLink />
        ) : (
          canOpen && (
            <Link
              href={`/management?tab=${key}`}
              className="mg-link"
              aria-label={`${t("management.accountUsage.manage")} · ${t(`management.accountUsage.${label}`)}`}
            >
              {t("management.accountUsage.manage")} <ArrowRight size={15} aria-hidden />
            </Link>
          )
        )}
      </div>
    </li>
  );
}

const STORAGE_UNITS = [
  { unit: "GB", bytes: 1e9 },
  { unit: "MB", bytes: 1e6 },
  { unit: "KB", bytes: 1e3 },
];

function StorageUsage({ planId, canManagePlan }: { planId: string | null; canManagePlan: boolean }) {
  const { t, i18n } = useTranslation();
  const { data, isError } = useQuery<{ usedBytes: number; limitBytes: number | null }>({
    queryKey: ["/api/subscription/image-storage", planId],
    queryFn: async () => (await apiRequest("GET", "/api/subscription/image-storage")).json(),
    retry: 1,
    staleTime: 0,
    refetchOnMount: "always",
  });
  if (!data && !isError) {
    return (
      <li className="mg-metric mg-storage" aria-busy="true">
        <Skeleton className="h-24 rounded-2xl" />
      </li>
    );
  }

  const size = (value: number) => {
    const { unit, bytes } = STORAGE_UNITS.find(({ bytes }) => value >= bytes) ?? { unit: "B", bytes: 1 };
    return `${(value / bytes).toLocaleString(i18n.language, { maximumFractionDigits: 2 })} ${unit}`;
  };
  const level = data && usageLevel({ current: data.usedBytes, limit: data.limitBytes });

  return (
    <li className="mg-metric mg-storage" data-level={level}>
      <div className="mg-metric-head">
        <span className="mg-icon">
          <HardDrive size={19} />
        </span>
        <h3>{t("profile.subscription.imageStorage")}</h3>
        {level && (
          <span className="mg-alert">
            <AlertCircle size={15} aria-hidden /> {t(`management.accountUsage.${level}`)}
          </span>
        )}
        {level && canManagePlan && <UpgradeLink />}
      </div>
      {data ? (
        <>
          <div className="mg-value">
            <strong>{size(data.usedBytes)}</strong>
            <span>
              / {data.limitBytes === null ? t("management.accountUsage.unlimited") : size(data.limitBytes)}
            </span>
          </div>
          {data.limitBytes !== null && <UsageMeter current={data.usedBytes} limit={data.limitBytes} />}
          {level === "full" && (
            <p className="mg-storage-note" role="status">
              {t("profile.subscription.storageFull")}
            </p>
          )}
        </>
      ) : (
        <p className="mg-storage-note">{t("profile.subscription.storageUnavailable")}</p>
      )}
    </li>
  );
}

function AccountPlans({ data, canManagePlan }: { data: AccountUsageData; canManagePlan: boolean }) {
  const { t, i18n } = useTranslation();
  const [showAll, setShowAll] = useState(false);
  const {
    data: plans = [],
    isLoading,
    isError,
    refetch,
  } = useQuery<SubscriptionPlan[]>({
    queryKey: ["/api/subscription/plans"],
    staleTime: 5 * 60 * 1000,
  });
  const { subscription, usage } = data;
  const current = plans.find((plan) =>
    subscription.planId === null ? plan.name === "Free" : plan.id === subscription.planId,
  );
  // Compare monthly list prices like the billing page, even when showing yearly rates.
  // Retired plans may have no catalog price, so avoid guessing their tier.
  const currentPrice = current?.price ?? (subscription.planId === null ? "0" : null);
  const priceDifference = (price: string | null) =>
    currentPrice === null ? 0 : Number(price) - Number(currentPrice);
  const alternatives = plans.filter((plan) => plan.id !== current?.id);
  const upgrades = alternatives
    .filter((plan) => priceDifference(plan.price) > 0)
    .sort((a, b) => Number(a.price) - Number(b.price));
  const prices = new Intl.NumberFormat(i18n.language, {
    style: "currency",
    currency: "USD",
    trailingZeroDisplay: "stripIfInteger",
  });
  const rows = [
    {
      id: subscription.planId,
      displayName: subscription.planName,
      price: currentPrice,
      yearlyPrice: current?.yearlyPrice,
      monthlyEmailLimit: usage.emails.limit,
      maxShops: usage.shops.limit,
      maxUsers: usage.users.limit,
    },
    ...(showAll ? alternatives : upgrades),
  ];
  // Cheapest first, so every step down the list is a step up in plan
  if (currentPrice !== null) rows.sort((a, b) => Number(a.price) - Number(b.price));
  const limits = [
    { label: "management.plans.emails", key: "monthlyEmailLimit" },
    { label: "management.accountUsage.shops", key: "maxShops" },
    { label: "management.accountUsage.teamMembers", key: "maxUsers" },
  ] as const;
  const planLimit = (plan: (typeof rows)[number], key: (typeof limits)[number]["key"]) =>
    key === "maxShops" ? includedShops(plan[key]) : plan[key];

  return (
    <section aria-labelledby="mg-plans-heading">
      <div className="mg-heading">
        <h2 id="mg-plans-heading">{t("management.plans.title")}</h2>
        {alternatives.length > upgrades.length && (
          <button
            type="button"
            className="mg-plans-toggle"
            aria-expanded={showAll}
            aria-controls="mg-plans"
            onClick={() => setShowAll(!showAll)}
          >
            {t(showAll ? "management.plans.showFewer" : "management.plans.showAll")}
            <ChevronDown size={16} aria-hidden />
          </button>
        )}
      </div>
      <ul className="mg-plans" id="mg-plans" aria-busy={isLoading}>
        <li className="mg-plan mg-plan-labels" aria-hidden>
          <div>
            {limits.map(({ label }) => (
              <span key={label}>{t(label)}</span>
            ))}
          </div>
        </li>
        {rows.map((plan) => {
          const isCurrent = plan.id === subscription.planId;
          const yearly = subscription.isYearly && plan.yearlyPrice != null;
          const price = yearly ? plan.yearlyPrice : plan.price;
          const difference = priceDifference(plan.price);
          const action =
            difference > 0
              ? t("management.accountUsage.upgrade")
              : difference < 0
                ? t("management.plans.downgrade")
                : t("management.plans.view");
          return (
            <li key={plan.id ?? "free"} className="mg-plan" data-current={isCurrent}>
              <div>
                <h3>{plan.displayName}</h3>
                {price != null && (
                  <p>
                    {prices.format(Number(price))}{" "}
                    {t(yearly ? "profile.subscription.perYear" : "profile.subscription.perMonth")}
                  </p>
                )}
              </div>
              <dl>
                {limits.map(({ label, key }) => {
                  const value = planLimit(plan, key);
                  const now = planLimit(rows.find((row) => row.id === subscription.planId)!, key);
                  const more = now !== null && (value === null || value > now);
                  return (
                    <div key={key}>
                      <dt>{t(label)}</dt>
                      <dd data-more={more}>
                        {value === null
                          ? t("management.accountUsage.unlimited")
                          : value.toLocaleString(i18n.language)}
                      </dd>
                    </div>
                  );
                })}
              </dl>
              {isCurrent ? (
                <span className="mg-badge" data-active="true">
                  <Crown size={16} aria-hidden /> {t("profile.subscription.currentPlanButton")}
                </span>
              ) : canManagePlan && plan.id ? (
                <Link
                  href={
                    subscription.planId
                      ? `/company?tab=subscription&plan=${encodeURIComponent(plan.id)}`
                      : "/select-plan"
                  }
                  className={plan.id === upgrades[0]?.id ? "nl-btn nl-primary" : "nl-btn"}
                  aria-label={`${action} · ${plan.displayName}`}
                >
                  {action} <ArrowUpRight size={16} aria-hidden />
                </Link>
              ) : null}
            </li>
          );
        })}
      </ul>
      {isLoading && <Skeleton className="mt-3 h-20 rounded-3xl" />}
      {isError && (
        <p className="mt-3" role="alert">
          {t("management.plans.error")}{" "}
          <button type="button" className="underline" onClick={() => refetch()}>
            {t("management.plans.retry")}
          </button>
        </p>
      )}
    </section>
  );
}

export function AccountUsage({
  query,
  canManagePlan,
}: {
  query: ReturnType<typeof useAccountUsage>;
  canManagePlan: boolean;
}) {
  const { t, i18n } = useTranslation();
  const { data, isLoading, error } = query;
  const { shopsTab, usersTab } = useManagementAccess();
  const { isLight } = useTenantPlan();

  if (isLoading) {
    return (
      <div className="mg-usage" aria-busy="true">
        <div className="mg-limits">
          {["emails", "shops", "users"].map((key) => (
            <Skeleton key={key} className="mg-metric h-60" />
          ))}
        </div>
        <Skeleton className="h-36 rounded-3xl" />
      </div>
    );
  }

  if (!data) {
    const denied = error?.message.startsWith("403:");
    return (
      <div className="ct-empty" role="alert">
        {denied ? (
          <>
            <ShieldAlert size={32} />
            <h2>{t("common.permissionDenied", "Permission Denied")}</h2>
            <p>{t("common.permissionDeniedDescription", "Contact your administrator to request access.")}</p>
          </>
        ) : (
          <>
            <AlertCircle size={32} />
            <h2>{t("management.accountUsage.error")}</h2>
          </>
        )}
      </div>
    );
  }

  const { subscription, usage } = data;
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium" });
  const unlimited = resources.every(({ key }) => usage[key].limit === null);

  return (
    <div className="mg-usage">
      <section aria-labelledby="mg-account-heading">
        <div className="mg-heading">
          <h2 id="mg-account-heading">{t("management.accountUsage.title")}</h2>
          <span
            className="mg-badge"
            data-active={subscription.status === "active" || subscription.status === "trialing"}
          >
            <Crown size={16} aria-hidden /> {subscription.planName}
          </span>
          <p className="mg-period">
            <CalendarDays size={16} />
            {t("management.accountUsage.billingPeriod")}
            <span>
              {date.formatRange(
                new Date(subscription.currentPeriodStart),
                new Date(subscription.currentPeriodEnd),
              )}
            </span>
          </p>
        </div>
        <ul className="mg-limits">
          <EmailUsage item={usage.emails} canManagePlan={canManagePlan} />
          {slotMetrics.map((metric) => {
            const { current, limit } = usage[metric.key];
            return (
              <SlotUsage
                key={metric.key}
                metric={metric}
                item={{ current, limit: metric.key === "shops" ? includedShops(limit) : limit }}
                canOpen={metric.key === "shops" ? shopsTab : usersTab}
                canManagePlan={canManagePlan}
              />
            );
          })}
          <StorageUsage planId={subscription.planId} canManagePlan={canManagePlan} />
        </ul>
      </section>
      <section aria-labelledby="mg-resources-heading">
        <div className="mg-heading">
          <h2 id="mg-resources-heading">{t("management.resourceUsage.title")}</h2>
          {unlimited && (
            <span className="mg-badge">
              <Infinity size={17} /> {t("management.accountUsage.unlimited")}
            </span>
          )}
        </div>
        <ul className="mg-resources">
          {resources.map(({ key, icon: Icon, color, href }) => {
            const { current, limit } = usage[key];
            const open =
              href && !(isLight && lightPlanPageBlock(href)) && (key !== "tags" || shopsTab) ? href : null;
            const content = (
              <>
                <span className="mg-icon" style={{ background: `var(--${color})` }}>
                  <Icon size={18} />
                </span>
                <h3>{t(`management.accountUsage.${key}`)}</h3>
                <div className="mg-value">
                  <strong>{current.toLocaleString(i18n.language)}</strong>
                  {!unlimited &&
                    (limit === null ? (
                      <Infinity size={18} aria-label={t("management.accountUsage.unlimited")} />
                    ) : (
                      <span>/ {limit.toLocaleString(i18n.language)}</span>
                    ))}
                </div>
                {open && <ArrowUpRight className="mg-open" size={17} aria-hidden />}
              </>
            );
            return (
              <li key={key}>
                {open ? (
                  <Link href={open} className="mg-resource">
                    {content}
                  </Link>
                ) : (
                  <div className="mg-resource">{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
      <AccountPlans key={subscription.planId} data={data} canManagePlan={canManagePlan} />
    </div>
  );
}
