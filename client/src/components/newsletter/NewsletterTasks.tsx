import { useTranslation } from "react-i18next";
import {
  ArrowUpRight,
  BarChart3,
  CircleCheck,
  CircleX,
  Clock,
  FileCheck2,
  Loader2,
  Send,
} from "lucide-react";
import type { NewsletterTaskStatus, NewsletterWithUser } from "@shared/schema";
import type { TaskStates } from "@/utils/newsletter-task-progress";
import "./newsletter-tasks.css";

interface TaskProps {
  newsletter: NewsletterWithUser;
  tasks: NewsletterTaskStatus[];
  states: TaskStates;
  recipients: number;
  sent?: number;
  analyticsRemaining: string;
  navigateToTab: (tab: string) => void;
}

const badges = {
  completed: { icon: CircleCheck, label: "completed" },
  pending: { icon: Clock, label: "pending" },
  running: { icon: Loader2, label: "inProgress" },
  failed: { icon: CircleX, label: "tasks.failed" },
};

export function NewsletterTasks({
  newsletter,
  tasks,
  states,
  recipients,
  sent,
  analyticsRemaining,
  navigateToTab,
}: TaskProps) {
  const { t, i18n } = useTranslation();
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium", timeStyle: "short" });
  const percent = new Intl.NumberFormat(i18n.language, { style: "percent" });
  const showStats = states.sending === "completed";
  const showLive = states.sending === "running" || states.sending === "failed";
  const action = showStats
    ? { tab: "detailed-stats", label: t("newsletter.view.tasks.showStats") }
    : showLive
      ? { tab: "live-tracking", label: t("newsletter.detail.viewLive") }
      : { tab: "content", label: t("newsletter.view.tasks.showContent") };
  const steps = [
    {
      type: "validation",
      title: t("newsletter.view.contentValidation"),
      icon: FileCheck2,
      tone: "lilac",
      description: t("newsletter.view.tasks.validation"),
    },
    {
      type: "sending",
      title: t("newsletter.view.emailDelivery"),
      icon: Send,
      tone: "coral",
      description:
        showStats && sent != null
          ? t("newsletter.detail.sentTo", { count: sent })
          : showLive && sent != null && recipients > 0
            ? t("newsletter.view.tasks.sendProgress", { sent, total: recipients })
            : t("newsletter.view.tasks.audience", { count: recipients }),
    },
    {
      type: "analytics",
      title: t("newsletter.view.analyticsCollection"),
      icon: BarChart3,
      tone: "blue",
      description: t("newsletter.view.tasks.analytics"),
    },
  ] as const;
  const completed = steps.filter(({ type }) => states[type] === "completed").length;
  const summary = t("newsletter.view.tasks.summary", { completed, total: steps.length });

  return (
    <section className="nd-card nt-panel">
      <div className="nt-summary">
        <div className="nt-progress" aria-hidden="true">
          <svg viewBox="0 0 72 72">
            <circle cx="36" cy="36" r="32" />
            {completed > 0 && (
              <circle
                cx="36"
                cy="36"
                r="32"
                pathLength={steps.length}
                strokeDasharray={`${completed} ${steps.length}`}
              />
            )}
          </svg>
          {percent.format(completed / steps.length)}
        </div>
        <div>
          <h2>{t("newsletter.view.processingStatus")}</h2>
          <p aria-live="polite">{summary}</p>
        </div>
        <button type="button" className="nd-live" onClick={() => navigateToTab(action.tab)}>
          {action.label}
          <ArrowUpRight size={16} />
        </button>
      </div>
      <ol>
        {steps.map(({ type, icon: Icon, tone, title, description }) => {
          const state = states[type];
          const { icon: StatusIcon, label } = badges[state];
          const task = tasks.find((item) => item.taskType === type);
          const completedAt =
            state === "completed" && (task?.completedAt ?? (type === "sending" ? newsletter.sentAt : null));
          const scheduledAt =
            state === "pending" &&
            type === "sending" &&
            newsletter.status === "scheduled" &&
            newsletter.scheduledAt;
          const dateValue = completedAt || scheduledAt;
          return (
            <li key={type} aria-current={state === "running" ? "step" : undefined}>
              <span className={`nd-icon nd-${tone}`}>
                <Icon size={22} aria-hidden />
              </span>
              <div>
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
              <div className="nt-result">
                <span className="nd-badge" data-state={state}>
                  <StatusIcon
                    className={state === "running" ? "motion-safe:animate-spin" : undefined}
                    size={14}
                    aria-hidden
                  />
                  {t("newsletter.view." + label)}
                </span>
                {dateValue && (
                  <time dateTime={new Date(dateValue).toISOString()}>
                    {scheduledAt && t("newsletter.status.scheduled") + " · "}
                    {date.format(new Date(dateValue))}
                  </time>
                )}
                {type === "analytics" && state === "running" && analyticsRemaining && (
                  <span>{t("newsletter.view.remaining", { time: analyticsRemaining })}</span>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
