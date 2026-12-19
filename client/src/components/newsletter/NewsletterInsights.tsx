import { SummarySparkline } from "@/components/SummarySparkline";
import { useState } from "react";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  CalendarClock,
  CalendarDays,
  ChartSpline,
  ChevronDown,
  Download,
  MailCheck,
  MailOpen,
  Monitor,
  MousePointerClick,
  Plus,
  Smartphone,
  Tablet,
  TrendingDown,
  TrendingUp,
  Users,
  HelpCircle,
} from "lucide-react";
import { startOfDay, startOfWeek } from "date-fns";
import { useTenantRecentEvents } from "@/hooks/useNewsletterTracking";
import {
  type LibraryItem,
  deviceFromAgent,
  report,
  reportCSV,
  totals,
  sentTime,
} from "@/utils/newsletter-report";

type Report = ReturnType<typeof report>;

export function ReportControls({
  data,
  days,
  onChange,
}: {
  data: Report;
  days: number;
  onChange: (days: number) => void;
}) {
  const { t } = useTranslation();
  function download() {
    const headers = [
      "ui.name",
      "ui.subject",
      "ui.date",
      "archived.recipients",
      "view.delivered",
      "ui.opens",
      "metrics.clicks",
    ].map((key) => t("newsletter." + key));
    const csv = reportCSV(data.current, headers);
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "newsletters.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <>
      <label className="nl-btn nl-select">
        <CalendarDays size={18} />
        <select
          aria-label={t("newsletter.ui.range")}
          value={days}
          onChange={(e) => onChange(Number(e.target.value))}
        >
          {[0, 7, 14, 30, 90].map((n) => (
            <option key={n} value={n}>
              {n ? t("newsletter.ui.days", { count: n }) : t("newsletter.ui.allTime")}
            </option>
          ))}
        </select>
        <ChevronDown size={15} />
      </label>
      <button className="nl-btn" disabled={!data.current.length} onClick={download}>
        <Download size={18} />
        {t("newsletter.ui.export")}
      </button>
    </>
  );
}

export function NewsletterSummary({ data }: { data: Report }) {
  const { t, i18n } = useTranslation();
  const number = new Intl.NumberFormat(i18n.language);
  const percent = new Intl.NumberFormat(i18n.language, { style: "percent", maximumFractionDigits: 1 });
  const trend = data.current.slice(-14).map((n) => totals([n]));
  const metrics = [
    {
      key: "recipients",
      Icon: Users,
      label: t("newsletter.archived.recipients"),
      caption: t("newsletter.ui.sends", { count: data.current.length }),
    },
    {
      key: "deliveryRate",
      Icon: MailCheck,
      label: t("newsletter.view.delivered"),
      caption:
        data.total.delivered == null
          ? t("newsletter.ui.noDelivery")
          : t("newsletter.detail.delivered", { count: data.total.delivered }),
    },
    {
      key: "openRate",
      Icon: MailOpen,
      label: t("newsletter.ui.rate"),
      caption: t("newsletter.detail.opens", { count: data.total.opens }),
    },
    {
      key: "clickRate",
      Icon: MousePointerClick,
      label: t("newsletter.view.clickRate"),
      caption: t("newsletter.detail.clicks", { count: data.total.clicks }),
    },
  ] as const;
  return (
    <div className="nl-summary">
      {metrics.map(({ key, Icon, label, caption }) => {
        const value = data.total[key],
          prior = data.previous?.[key];
        const delta =
          value == null || prior == null
            ? null
            : key === "recipients"
              ? prior
                ? (value - prior) / prior
                : null
              : value - prior;
        const line = trend.map((row) => row[key]);
        return (
          <section key={key}>
            <h3>
              <span>
                <Icon size={19} />
              </span>
              {label}
            </h3>
            <div className="nl-figure">
              <strong>
                {value == null ? "—" : key === "recipients" ? number.format(value) : percent.format(value)}
              </strong>
              <SummarySparkline values={line} />
            </div>
            <div>
              {delta != null && delta !== 0 && (
                <b title={t("newsletter.ui.comparison")}>
                  {delta < 0 ? <TrendingDown size={14} /> : <TrendingUp size={14} />}
                  {key === "recipients"
                    ? percent.format(delta)
                    : t("newsletter.ui.points", {
                        value: (delta * 100).toLocaleString(i18n.language, { maximumFractionDigits: 1 }),
                      })}
                </b>
              )}
              {caption}
            </div>
          </section>
        );
      })}
    </div>
  );
}

const devices = [
  { key: "mobile", Icon: Smartphone, color: "#ad7ee6" },
  { key: "desktop", Icon: Monitor, color: "#7faef0" },
  { key: "tablet", Icon: Tablet, color: "#f4a765" },
  { key: "unknown", Icon: HelpCircle, color: "#a0a5b8" },
] as const;

function DeviceBreakdown({ tenantId, items }: { tenantId?: string; items: LibraryItem[] }) {
  const { t, i18n } = useTranslation();
  const events = useTenantRecentEvents(items.length ? tenantId : undefined, 250, "newsletter");
  const ids = new Set(items.map((n) => n.id));
  const opens = (events ?? [])
    .filter((e) => e.eventType === "opened" && ids.has(e.campaignId))
    .map((e) => deviceFromAgent(e.metadata?.userAgent ?? e.metadata?.user_agent));
  const counts = devices
    .map((device) => ({ ...device, value: opens.filter((d) => d === device.key).length }))
    .filter((d) => d.value);
  return (
    <section className="nl-devices">
      <h2>{t("newsletter.ui.devices")}</h2>
      <p className="nl-caption">{t("newsletter.ui.deviceScope")}</p>
      {opens.length ? (
        <div className="nl-device-detail">
          <div className="nl-ring">
            <PieChart width={142} height={142}>
              <Pie
                data={counts}
                dataKey="value"
                startAngle={90}
                endAngle={-270}
                innerRadius={48}
                outerRadius={68}
                paddingAngle={counts.length > 1 ? 3 : 0}
                stroke="none"
                isAnimationActive={false}
              >
                {counts.map((d) => (
                  <Cell key={d.key} fill={d.color} />
                ))}
              </Pie>
            </PieChart>
            <div>
              <strong>{opens.length}</strong>
              {t("newsletter.ui.opens")}
            </div>
          </div>
          <div>
            {counts.map(({ key, Icon, value, color }) => (
              <div className="nl-device" key={key}>
                <i style={{ background: color }} />
                <Icon size={16} />
                {t("newsletter.ui." + key)}
                <b>{(value / opens.length).toLocaleString(i18n.language, { style: "percent" })}</b>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="nl-placeholder">{t("newsletter.ui.noDevices")}</p>
      )}
    </section>
  );
}

export function NewsletterInsights({
  newsletters,
  data,
  tenantId,
  create,
}: {
  newsletters: LibraryItem[];
  data: Report;
  tenantId?: string;
  create?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const [period, setPeriod] = useState("day");
  const date = new Intl.DateTimeFormat(i18n.language, { month: "short", day: "numeric" });
  const time = new Intl.DateTimeFormat(i18n.language, { hour: "numeric", minute: "2-digit" });
  const upcoming = newsletters
    .filter((n) => n.status === "scheduled" && n.scheduledAt)
    .sort((a, b) => +new Date(a.scheduledAt!) - +new Date(b.scheduledAt!));
  const groups = new Map<number, LibraryItem[]>();
  for (const n of data.current) {
    if (!n.sentAt) continue;
    const key = period === "day" ? +startOfDay(sentTime(n)) : +startOfWeek(sentTime(n), { weekStartsOn: 1 });
    const group = groups.get(key) ?? [];
    group.push(n);
    groups.set(key, group);
  }
  const points = Array.from(groups, ([timestamp, items]) => ({ timestamp, ...totals(items) }));
  const peak = Math.max(0, ...points.map((p) => Math.max(p.opens, p.clicks)));
  const series = [
    { key: "opens", label: t("newsletter.ui.opens"), color: "#9259db" },
    { key: "clicks", label: t("newsletter.metrics.clicks"), color: "#f28d46" },
  ];
  return (
    <aside className="nl-insights">
      <section>
        <div className="nl-chart-header">
          <h2>{t("newsletter.ui.performance")}</h2>
          <label className="nl-btn nl-select">
            <select
              aria-label={t("newsletter.ui.group")}
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            >
              <option value="day">{t("newsletter.ui.day")}</option>
              <option value="week">{t("newsletter.ui.week")}</option>
            </select>
            <ChevronDown size={14} />
          </label>
        </div>
        {points.length ? (
          <>
            <div className="nl-legend">
              {series.map((s) => (
                <span key={s.key}>
                  <i style={{ background: s.color }} />
                  {s.label}
                </span>
              ))}
            </div>
            <ResponsiveContainer width="100%" height={216}>
              <AreaChart data={points} margin={{ top: 14, left: 0, right: 18, bottom: 4 }}>
                <defs>
                  <linearGradient id="nl-wash" x1="0" x2="0" y1="0" y2="1">
                    <stop stopColor="#cfa5ff" stopOpacity=".74" />
                    <stop offset="1" stopColor="#eedcff" stopOpacity=".14" />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--nl-line)" strokeDasharray="4 5" />
                <YAxis
                  width={38}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                  tickCount={Math.min(4, Math.max(2, peak + 1))}
                  tick={{ fontSize: 11, fill: "var(--nl-muted)" }}
                  tickFormatter={(value) =>
                    Intl.NumberFormat(i18n.language, { notation: "compact" }).format(value)
                  }
                />
                <XAxis
                  dataKey="timestamp"
                  tickFormatter={(v) => date.format(v)}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={22}
                  tick={{ fontSize: 12, fill: "var(--nl-muted)" }}
                  interval="preserveStartEnd"
                  tickMargin={10}
                />
                <Tooltip
                  labelFormatter={(v) => new Date(Number(v)).toLocaleDateString(i18n.language)}
                  contentStyle={{
                    background: "#14151c",
                    color: "white",
                    fontSize: 13,
                    border: 0,
                    borderRadius: 15,
                  }}
                  itemStyle={{ color: "white" }}
                />
                {series.map(({ key, label, color }, i) => (
                  <Area
                    key={key}
                    type="monotone"
                    name={label}
                    dataKey={key}
                    stroke={color}
                    strokeWidth={3}
                    strokeDasharray={i ? "7 5" : undefined}
                    fill={i ? "none" : "url(#nl-wash)"}
                    dot={points.length < 12 ? { r: i ? 2 : 5, fill: color } : false}
                    activeDot={{ r: 5 }}
                    isAnimationActive={false}
                  />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          </>
        ) : (
          <div className="nl-placeholder">
            <ChartSpline />
            {t("newsletter.ui.noPeriod")}
          </div>
        )}
      </section>
      <DeviceBreakdown tenantId={tenantId} items={data.current} />
      <section className="nl-schedule">
        <div className="nl-chart-header">
          <CalendarClock size={21} />
          <div>
            <h2>{t("newsletter.ui.queue")}</h2>
            {!upcoming.length && <p className="nl-caption">{t("newsletter.ui.noSchedule")}</p>}
          </div>
          {create && (
            <button className="nl-round" onClick={create} aria-label={t("newsletter.createNew")}>
              <Plus size={19} />
            </button>
          )}
        </div>
        {!!upcoming.length && (
          <div className="nl-queue">
            {upcoming.slice(0, 3).map((item) => {
              const when = new Date(item.scheduledAt!);
              return (
                <Link key={item.id} href={`/newsletters/${item.id}`}>
                  <time>
                    {date.format(when)}
                    <small>{time.format(when)}</small>
                  </time>
                  <div>
                    <strong>{item.title}</strong>
                    <small>{item.subject}</small>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </aside>
  );
}
