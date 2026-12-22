import { includedShops } from "@shared/planFeatures";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { SubscriptionPlan } from "@shared/schema";
import {
  AlertCircle,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  Contact,
  Crown,
  FileText,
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

const planMetrics = [
  { key: "emails", icon: Mail, label: "emailsSent", color: "blue" },
  { key: "shops", icon: Store, label: "shops", color: "green" },
  { key: "users", icon: Users, label: "teamMembers", color: "lilac" },
] as const;

const resources = [
  { key: "contacts", icon: Contact, color: "blue" },
  { key: "lists", icon: ListChecks, color: "green" },
  { key: "forms", icon: FileText, color: "lilac" },
  { key: "newsletters", icon: Newspaper, color: "peach" },
  { key: "campaigns", icon: Megaphone, color: "pink" },
  { key: "appointments", icon: CalendarDays, color: "yellow" },
  { key: "tags", icon: Tag, color: "blue" },
] as const;

interface UsageItem {
  current: number;
  limit: number | null;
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
  usage: Record<(typeof planMetrics | typeof resources)[number]["key"], UsageItem>;
}

export function useAccountUsage(enabled: boolean) {
  return useQuery<AccountUsageData>({
    queryKey: ["/api/account-usage"],
    refetchInterval: 60000,
    enabled,
  });
}

function UsageRing({ current, limit }: { current: number; limit: number }) {
  const { i18n } = useTranslation();
  const ratio = Math.min(current / limit, 1);
  const percent = ratio.toLocaleString(i18n.language, {
    style: "percent",
    maximumFractionDigits: 1,
  });
  return (
    <span className="mg-ring">
      <svg aria-hidden viewBox="0 0 100 100" fill="none" strokeWidth="9">
        <circle cx="50" cy="50" r="44" stroke="var(--soft)" />
        {ratio > 0 && (
          <circle
            cx="50"
            cy="50"
            r="44"
            pathLength="100"
            stroke="currentColor"
            strokeLinecap="round"
            strokeDasharray="100"
            strokeDashoffset={100 * (1 - ratio)}
            transform="rotate(-90 50 50)"
          />
        )}
      </svg>
      {percent}
    </span>
  );
}

function UsageMetric({
  metric,
  item,
  canManagePlan,
}: {
  metric: (typeof planMetrics)[number];
  item: UsageItem;
  canManagePlan: boolean;
}) {
  const { t, i18n } = useTranslation();
  const { key, label, icon: Icon, color } = metric;
  const { current } = item;
  const limit = key === "shops" ? includedShops(item.limit) : item.limit;
  const upgrade =
    canManagePlan && (key === "shops" || key === "users") && limit !== null && limit <= 1;
  const remaining = limit === null ? null : Math.max(0, limit - current);
  const level =
    limit === null ? undefined : current >= limit ? "full" : current >= limit * 0.8 ? "near" : undefined;

  return (
    <li className="mg-metric" style={{ background: `var(--${color})` }} data-level={level}>
      <div className="mg-measure">
        <h3>
          <span className="mg-icon">
            <Icon size={19} />
          </span>
          {t(`management.accountUsage.${label}`)}
        </h3>
        <div className="mg-value">
          <strong>{current.toLocaleString(i18n.language)}</strong>
          {limit !== null && <span>/ {limit.toLocaleString(i18n.language)}</span>}
        </div>
        {upgrade ? (
          <Link href="/company?tab=subscription">
            {t("management.accountUsage.upgrade")} <ArrowUpRight size={15} />
          </Link>
        ) : (
          <p>
            {level && <AlertCircle size={15} aria-label={t(`management.accountUsage.${level}`)} />}
            {remaining === null
              ? t("management.accountUsage.unlimited")
              : remaining === 0
                ? t("management.accountUsage.full")
                : t("management.accountUsage.remaining", {
                    count: remaining,
                    amount: remaining.toLocaleString(i18n.language),
                  })}
          </p>
        )}
      </div>
      {limit === null ? (
        <Infinity className="mg-unlimited" />
      ) : (
        limit > 0 && <UsageRing current={current} limit={limit} />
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
  const upgrades = alternatives.filter((plan) => priceDifference(plan.price) > 0);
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
            <li key={plan.id ?? "free"} className="mg-plan">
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
                {[
                  { label: "management.plans.emails", value: plan.monthlyEmailLimit },
                  { label: "management.accountUsage.shops", value: includedShops(plan.maxShops) },
                  { label: "management.accountUsage.teamMembers", value: plan.maxUsers },
                ].map(({ label, value }) => (
                  <div key={label}>
                    <dt>{t(label)}</dt>
                    <dd>
                      {value === null
                        ? t("management.accountUsage.unlimited")
                        : value.toLocaleString(i18n.language)}
                    </dd>
                  </div>
                ))}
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
                  className={difference > 0 ? "nl-btn nl-primary" : "nl-btn"}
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

  if (isLoading) {
    return (
      <div className="mg-usage" aria-busy="true">
        <div className="mg-limits">
          {planMetrics.map(({ key }) => (
            <Skeleton key={key} className="h-44 rounded-3xl" />
          ))}
        </div>
        <Skeleton className="h-40 rounded-3xl" />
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
          <span className="mg-badge" data-active={subscription.status === "active" || subscription.status === "trialing"}>
            <Crown size={16} /> {subscription.planName}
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
          {planMetrics.map((metric) => (
            <UsageMetric
              key={metric.key}
              metric={metric}
              item={usage[metric.key]}
              canManagePlan={canManagePlan}
            />
          ))}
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
          {resources.map(({ key, icon: Icon, color }) => {
            const { current, limit } = usage[key];
            return (
              <li key={key}>
                <span className="mg-icon" style={{ background: `var(--${color})` }}>
                  <Icon size={20} />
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
              </li>
            );
          })}
        </ul>
      </section>
      <AccountPlans key={subscription.planId} data={data} canManagePlan={canManagePlan} />
    </div>
  );
}
