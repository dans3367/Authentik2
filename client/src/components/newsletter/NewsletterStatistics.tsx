import { useState } from "react";
import { useCampaign } from "@/hooks/useCampaign";
import { useLocation } from "wouter";
import {
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleAlert,
  Clock,
  ExternalLink,
  History,
  Mail,
  MailCheck,
  MailOpen,
  MousePointerClick,
  RefreshCw,
  Search,
  ShieldOff,
  TriangleAlert,
  UserRound,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { TaskStates } from "@/utils/newsletter-task-progress";
import type { DeliveryStats } from "./NewsletterOverview";
import EmailActivityTimelineModal from "@/components/EmailActivityTimelineModal";
import { ReactionInsightsSection } from "./ReactionInsightsSection";
import "./newsletter-statistics.css";

export interface RecipientStats {
  id: string;
  recipientId?: string;
  recipientEmail: string;
  status: string;
  openCount: number;
  clickCount: number;
  resendId?: string;
}

const pageSize = 10;

interface ActivityProps {
  recipients: number;
  emails: RecipientStats[];
  loading: boolean;
  refreshing: boolean;
  error: boolean;
  refresh: () => void;
  /** Set while a manual refresh is on cooldown. */
  cooldownTitle?: string;
  totalOpens?: number;
  totalClicks?: number;
}

interface StatisticsProps extends ActivityProps {
  newsletterId: string;
  sent: boolean;
  reactionsEnabled: boolean;
  showReactions: () => void;
  delivery: DeliveryStats;
  opens: number;
  clicks: number;
  analytics: TaskStates["analytics"];
  remaining: string;
  progress: number;
}

export function NewsletterStatistics({
  newsletterId,
  sent,
  reactionsEnabled,
  showReactions,
  delivery,
  recipients,
  opens,
  clicks,
  analytics,
  remaining,
  progress,
  ...activity
}: StatisticsProps) {
  const { t, i18n } = useCampaign();
  const number = new Intl.NumberFormat(i18n.language);
  const percent = new Intl.NumberFormat(i18n.language, { style: "percent", maximumFractionDigits: 1 });
  const delivered = delivery.delivered ?? 0;
  const metrics = [
    {
      label: t("newsletter.view.delivered"),
      value: delivery.delivered,
      base: recipients,
      tone: "green",
      Icon: MailCheck,
    },
    { label: t("newsletter.view.uniqueOpens"), value: opens, base: delivered, tone: "lilac", Icon: MailOpen },
    {
      label: t("newsletter.view.liveTracking.uniqueClicks"),
      value: clicks,
      base: delivered,
      tone: "blue",
      Icon: MousePointerClick,
    },
  ].map((metric) => ({
    ...metric,
    rate: metric.base > 0 && metric.value != null ? metric.value / metric.base : null,
  }));
  const issues = [
    { label: t("newsletter.view.bounces"), value: delivery.bounced, Icon: TriangleAlert },
    { label: t("newsletter.view.complaints"), value: delivery.complained, Icon: CircleAlert },
    { label: t("newsletter.view.suppressed"), value: delivery.suppressed, Icon: ShieldOff },
  ];
  const StateIcon = analytics === "completed" ? CircleCheck : analytics === "failed" ? CircleAlert : Clock;

  if (!sent)
    return (
      <section className="nd-card ns-empty">
        <Mail size={25} />
        <h2>{t("newsletter.view.notSentYet")}</h2>
        <p>{t("newsletter.view.notSentYetDesc")}</p>
      </section>
    );

  return (
    <div className="ns-panel">
      <section className="nd-card ns-report">
        <header>
          <h2>{t("newsletter.report.title")}</h2>
          <span className="nd-badge" data-state={analytics}>
            <StateIcon size={15} />
            {t("newsletter.report." + analytics)}
            {analytics === "running" &&
              remaining &&
              " · " + t("newsletter.view.remaining", { time: remaining })}
          </span>
        </header>
        {analytics === "running" && remaining && (
          <progress aria-label={t("newsletter.view.analyticsCollection")} max={1} value={progress} />
        )}
        <div className="ns-results">
          <div className="ns-rings" aria-hidden="true">
            <svg viewBox="0 0 180 180">
              {metrics.map(({ tone, rate }, i) => {
                const radius = 82 - i * 17;
                return (
                  <g key={tone} className={`ns-${tone}`}>
                    <circle cx="90" cy="90" r={radius} />
                    {rate != null && rate > 0 && (
                      <circle
                        cx="90"
                        cy="90"
                        r={radius}
                        pathLength="100"
                        strokeDasharray={`${Math.min(rate * 100, 100)} 100`}
                      />
                    )}
                  </g>
                );
              })}
            </svg>
            <Mail size={30} strokeWidth={1.65} />
          </div>
          <dl className="ns-metrics">
            {metrics.map(({ label, Icon, tone, value, base, rate }) => (
              <div key={tone}>
                <dt>
                  <span className={`nd-icon nd-${tone}`}>
                    <Icon size={19} />
                  </span>
                  {label}
                </dt>
                <dd
                  title={t(
                    tone === "green" ? "newsletter.report.deliveryBase" : "newsletter.report.activityBase",
                  )}
                >
                  {value == null
                    ? "—"
                    : t("newsletter.report.ratio", {
                        value: number.format(value),
                        total: number.format(base),
                      })}
                  <strong>{rate == null ? "—" : percent.format(rate)}</strong>
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="ns-foot">
          <dl className="ns-issues">
            {issues.map(({ label, value, Icon }) => (
              <div key={label} data-alert={value > 0}>
                <dt>
                  <Icon size={16} />
                  {label}
                </dt>
                <dd>{number.format(value)}</dd>
              </div>
            ))}
          </dl>
          {reactionsEnabled && (
            <ReactionInsightsSection newsletterId={newsletterId} onViewReactions={showReactions} />
          )}
        </div>
      </section>
      <RecipientActivity recipients={recipients} {...activity} />
    </div>
  );
}

function RecipientActivity({
  recipients,
  emails,
  loading,
  refreshing,
  refresh,
  cooldownTitle,
  error,
  totalOpens,
  totalClicks,
}: ActivityProps) {
  const { t, i18n } = useCampaign();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const query = search.trim().toLowerCase();
  const rows = emails.filter((row) => row.recipientEmail.toLowerCase().includes(query));
  const pageCount = Math.ceil(rows.length / pageSize);
  const currentPage = Math.max(0, Math.min(page, pageCount - 1));
  const start = currentPage * pageSize;
  const visibleRows = rows.slice(start, start + pageSize);
  const number = new Intl.NumberFormat(i18n.language);
  const totals =
    totalOpens != null && totalClicks != null
      ? t("newsletter.report.totals", {
          opens: t("newsletter.detail.opens", { count: totalOpens }),
          clicks: t("newsletter.detail.clicks", { count: totalClicks }),
        })
      : t("newsletter.detail.repeats");
  return (
    <section className="nd-card ns-activity">
      <header>
        <div>
          <h2>{t("newsletter.report.activity")}</h2>
          <p>{totals}</p>
        </div>
        <div className="ns-tools">
          <label>
            <Search size={16} />
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(0);
              }}
              aria-label={t("newsletter.view.searchRecipients")}
              placeholder={t("newsletter.report.search")}
            />
          </label>
          <button
            type="button"
            disabled={refreshing || !!cooldownTitle}
            aria-label={t("newsletter.view.refresh")}
            title={cooldownTitle ?? t("newsletter.view.refresh")}
            onClick={() => refresh()}
          >
            <RefreshCw size={16} className={refreshing ? "motion-safe:animate-spin" : ""} />
          </button>
        </div>
      </header>
      {emails.length > 0 && emails.length < recipients && (
        <p className="ns-scope">
          {t("newsletter.report.scope", {
            loaded: number.format(emails.length),
            total: number.format(recipients),
          })}
        </p>
      )}
      {error && <p role="alert">{t("newsletter.report.error")}</p>}
      {loading ? (
        <div className="ns-empty" role="status">
          {t("newsletter.view.liveTracking.loadingEvents")}
        </div>
      ) : rows.length ? (
        <table aria-label={t("newsletter.report.activity")}>
          <thead>
            <tr>
              <th>{t("newsletter.report.recipient")}</th>
              <th>{t("newsletter.report.status")}</th>
              <th>{t("newsletter.report.opens")}</th>
              <th>{t("newsletter.view.clicks")}</th>
              <th>
                <span className="sr-only">{t("newsletter.report.actions")}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row) => (
              <tr key={row.id}>
                <td>
                  <div className="ns-address">
                    <span aria-hidden>{row.recipientEmail.charAt(0).toUpperCase()}</span>
                    <strong title={row.recipientEmail}>{row.recipientEmail}</strong>
                  </div>
                </td>
                <td>
                  <span className="ns-status" data-status={row.status}>
                    {t("newsletter.report.states." + row.status, { defaultValue: row.status })}
                  </span>
                </td>
                <td>
                  <span>{t("newsletter.report.opens")}</span>
                  {number.format(row.openCount)}
                </td>
                <td>
                  <span>{t("newsletter.view.clicks")}</span>
                  {number.format(row.clickCount)}
                </td>
                <td>
                  <RecipientActions row={row} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        !error && (
          <p className="ns-empty" role="status">
            {t(query ? "newsletter.view.noRecipientsMatch" : "newsletter.view.noEmailDataYet")}
          </p>
        )
      )}
      {rows.length > 0 && emails.length > 1 && (
        <div className="ns-count">
          <p aria-live="polite">
            {pageCount > 1
              ? t("newsletter.report.range", {
                  first: start + 1,
                  last: start + visibleRows.length,
                  total: rows.length,
                })
              : t("newsletter.detail.recipientStats", { shown: rows.length, total: emails.length })}
          </p>
          {pageCount > 1 && (
            <div className="ns-tools">
              <button
                type="button"
                aria-label={t("common.previous")}
                disabled={currentPage === 0}
                onClick={() => setPage(currentPage - 1)}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                aria-label={t("common.next")}
                disabled={currentPage === pageCount - 1}
                onClick={() => setPage(currentPage + 1)}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function RecipientActions({ row }: { row: RecipientStats }) {
  const { t } = useCampaign();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const viewContact = async () => {
    try {
      let id = row.recipientId;
      if (!id) {
        const response = await apiRequest(
          "GET",
          `/api/email-contacts?search=${encodeURIComponent(row.recipientEmail)}&limit=1`,
        );
        const { contacts } = await response.json();
        const contact = contacts?.[0];
        if (contact?.email?.toLowerCase() === row.recipientEmail.toLowerCase()) id = contact.id;
      }
      if (id) navigate(`/contacts/view/${id}`);
      else toast({ title: t("newsletter.report.missingContact"), variant: "destructive" });
    } catch {
      toast({ title: t("newsletter.report.contactError"), variant: "destructive" });
    }
  };
  return (
    <div className="ns-actions">
      <EmailActivityTimelineModal
        contactEmail={row.recipientEmail}
        contactId={row.recipientId}
        trigger={
          <button
            type="button"
            title={t("newsletter.report.history")}
            aria-label={t("newsletter.report.history")}
          >
            <History size={17} />
          </button>
        }
      />
      <button
        type="button"
        title={t("newsletter.report.contact")}
        aria-label={t("newsletter.report.contact")}
        onClick={viewContact}
      >
        <UserRound size={17} />
      </button>
      {row.resendId && (
        <a
          href={`https://resend.com/emails/${row.resendId}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t("newsletter.report.provider")}
          title={t("newsletter.report.provider")}
        >
          <ExternalLink size={16} />
        </a>
      )}
    </div>
  );
}
