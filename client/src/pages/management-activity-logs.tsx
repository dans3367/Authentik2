import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useSearch } from "wouter";
import type { TFunction } from "i18next";
import { apiRequest } from "@/lib/queryClient";
import { usePermissions } from "@/hooks/usePermissions";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Activity,
  Archive,
  Boxes,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  MousePointerClick,
  Pencil,
  Plus,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  X,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import "./management-activity.css";

const ENTITY_TYPES = ["shop", "user", "contact", "newsletter", "appointment", "email", "tag", "template"];
const ACTIVITY_TYPES = ["created", "updated", "deleted", "sent", "scheduled", "cancelled", "archived"];
const TIME_RANGES = ["1h", "24h", "7d", "30d", "90d"] as const;
type TimeRange = (typeof TIME_RANGES)[number];

const HOUR = 60 * 60 * 1000;
const RANGE_MS: Record<TimeRange, number> = {
  "1h": HOUR,
  "24h": 24 * HOUR,
  "7d": 7 * 24 * HOUR,
  "30d": 30 * 24 * HOUR,
  "90d": 90 * 24 * HOUR,
};
const PAGE_SIZE = 25;

const activityIcons: Record<string, LucideIcon> = {
  created: Plus,
  updated: Pencil,
  deleted: Trash2,
  sent: Send,
  scheduled: Calendar,
  archived: Archive,
  cancelled: XCircle,
};

type Change = { old: unknown; new: unknown };
type CountRow = { count?: number | string };
type EntityCount = CountRow & { entityType: string };
type ActionCount = CountRow & { activityType: string };
type HourCount = CountRow & { startTime: string };
type LogUser = { firstName?: string | null; lastName?: string | null; email?: string | null; avatarUrl?: string | null };
interface ActivityLog {
  id: string;
  createdAt: string;
  activityType: string;
  entityType: string;
  entityName?: string | null;
  description?: string | null;
  changes?: unknown;
  user?: LogUser | null;
}
interface LogsResponse {
  logs: ActivityLog[];
  pagination?: { total: number; hasMore: boolean };
}
interface StatsResponse {
  byEntityType?: EntityCount[];
  byActivityType?: ActionCount[];
  timeline?: HourCount[];
}

const count = (row: CountRow) => Number(row.count) || 0;
const byCount = <T extends CountRow>(rows: T[] = []) => [...rows].sort((a, b) => count(b) - count(a));

function useLabels() {
  const { t } = useTranslation();
  return {
    action: (type: string) => t(`activityFeed.types.${type}`, { defaultValue: type }),
    entity: (type: string) => t(`management.activityLogs.entities.${type}`, { defaultValue: type }),
    field: (name: string) => t(`activityFeed.fields.${name}`, { defaultValue: name }),
  };
}

function formatValue(value: unknown, t: TFunction): string {
  if (value === null || value === undefined || value === "") return t("management.activityLogs.values.empty");
  if (typeof value === "boolean") return t(value ? "management.activityLogs.values.yes" : "management.activityLogs.values.no");
  if (Array.isArray(value)) return value.length ? value.join(", ") : t("management.activityLogs.values.none");
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

// Logs store changes as { field: { old, new } }, sometimes as a JSON string; keep the fields that really changed.
function realChanges(changes: unknown): [string, Change][] {
  let parsed: unknown = changes;
  if (typeof changes === "string") {
    try {
      parsed = JSON.parse(changes);
    } catch {
      return [];
    }
  }
  if (!parsed || typeof parsed !== "object") return [];
  return Object.entries(parsed as Record<string, unknown>).filter(
    (entry): entry is [string, Change] => {
      const value = entry[1];
      return (
        !!value &&
        typeof value === "object" &&
        "old" in value &&
        "new" in value &&
        JSON.stringify((value as Change).old) !== JSON.stringify((value as Change).new)
      );
    },
  );
}

function userName(user: LogUser | null | undefined) {
  if (user?.firstName && user.lastName) return `${user.firstName} ${user.lastName}`;
  return user?.firstName || user?.email || null;
}

function initials(name: string) {
  const parts = name.split(/[\s@.]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

function ActionChip({ type }: { type: string }) {
  const labels = useLabels();
  const Icon = activityIcons[type] ?? Activity;
  return (
    <span className="ma-action" data-type={type}>
      <Icon aria-hidden />
      {labels.action(type)}
    </span>
  );
}

function Summary({ stats, range }: { stats?: StatsResponse; range: TimeRange }) {
  const { t, i18n } = useTranslation();
  const labels = useLabels();
  const number = (value: number) => value.toLocaleString(i18n.language);
  const entities = byCount(stats?.byEntityType);
  const actions = byCount(stats?.byActivityType);
  const busiest = byCount(stats?.timeline)[0];
  const total = entities.reduce((sum, row) => sum + count(row), 0);
  const breakdown = (rows: { label: string; value: number }[]) =>
    rows.length ? rows.map(({ label, value }) => `${label} ${number(value)}`).join(" · ") : t("management.activityLogs.stats.noData");
  const hour = busiest
    ? new Intl.DateTimeFormat(i18n.language, { month: "short", day: "numeric", hour: "numeric" }).format(new Date(busiest.startTime))
    : t("management.activityLogs.stats.noData");

  const metrics: { icon: LucideIcon; title: string; value?: string; detail: string }[] = [
    {
      icon: Activity,
      title: t("management.activityLogs.stats.totalEvents"),
      value: stats && number(total),
      detail: t(`management.activityLogs.timeRanges.${range}`),
    },
    {
      icon: Boxes,
      title: t("management.activityLogs.stats.topEntities"),
      value: stats && (entities[0] ? labels.entity(entities[0].entityType) : "—"),
      detail: breakdown(entities.slice(0, 3).map((row) => ({ label: labels.entity(row.entityType), value: count(row) }))),
    },
    {
      icon: MousePointerClick,
      title: t("management.activityLogs.stats.topActions"),
      value: stats && (actions[0] ? labels.action(actions[0].activityType) : "—"),
      detail: breakdown(actions.slice(0, 3).map((row) => ({ label: labels.action(row.activityType), value: count(row) }))),
    },
    {
      icon: Clock,
      title: t("management.activityLogs.stats.busiestHour"),
      value: stats && (busiest ? t("management.activityLogs.stats.events", { count: count(busiest), amount: number(count(busiest)) }) : "—"),
      detail: hour,
    },
  ];

  return (
    <div className="nl-summary ct-overview ma-summary">
      {metrics.map(({ icon: Icon, title, value, detail }) => (
        <section key={title}>
          <span className="ct-icon">
            <Icon size={21} />
          </span>
          <div>
            <h3>{title}</h3>
            <strong>{value ?? "—"}</strong>
            <p>{stats ? detail : " "}</p>
          </div>
        </section>
      ))}
    </div>
  );
}

function ChangeList({ changes }: { changes: [string, Change][] }) {
  const { t } = useTranslation();
  const labels = useLabels();
  return (
    <dl className="ma-change-list">
      {changes.map(([field, value]) => (
        <div key={field}>
          <dt>{labels.field(field)}</dt>
          <dd>
            <s>{formatValue(value.old, t)}</s>
            <ChevronRight aria-hidden />
            <span>{formatValue(value.new, t)}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

function LogRow({ log, open, onToggle }: { log: ActivityLog; open: boolean; onToggle: () => void }) {
  const { t, i18n } = useTranslation();
  const labels = useLabels();
  const changes = useMemo(() => realChanges(log.changes), [log.changes]);
  const name = userName(log.user);
  const when = new Date(log.createdAt);
  const panelId = `ma-changes-${log.id}`;
  const title = log.entityName || log.description || "—";

  return (
    <>
      <tr className="ma-row" data-open={open || undefined}>
        <td className="ma-time">
          <time dateTime={log.createdAt} title={when.toLocaleString(i18n.language)}>
            <span>{new Intl.DateTimeFormat(i18n.language, { month: "short", day: "numeric" }).format(when)}</span>
            {new Intl.DateTimeFormat(i18n.language, { hour: "numeric", minute: "2-digit" }).format(when)}
          </time>
        </td>
        <td className="ma-act">
          <ActionChip type={log.activityType} />
        </td>
        <td className="ma-ent">
          <span className="ma-entity">{labels.entity(log.entityType)}</span>
        </td>
        <td className="ma-desc">
          <div>
            <strong>{title}</strong>
            {changes.length > 0 && (
              <button
                type="button"
                className="ma-toggle"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={onToggle}
              >
                {t("management.activityLogs.changes", { count: changes.length })}
                <ChevronDown aria-hidden />
              </button>
            )}
          </div>
          {log.entityName && log.description && <p>{log.description}</p>}
        </td>
        <td className="ma-who">
          <span className="ma-user" data-system={!name || undefined}>
            <span className="ma-avatar" aria-hidden>
              {name ? initials(name) : <Activity size={13} />}
            </span>
            <span>{name ?? t("management.activityLogs.system")}</span>
          </span>
        </td>
      </tr>
      {open && changes.length > 0 && (
        <tr className="ma-changes" id={panelId}>
          <td colSpan={5}>
            <ChangeList changes={changes} />
          </td>
        </tr>
      )}
    </>
  );
}

function LogTable({ logs }: { logs: ActivityLog[] }) {
  const { t } = useTranslation();
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <table className="ma-table">
      <thead>
        <tr>
          <th>{t("management.activityLogs.table.timestamp")}</th>
          <th>{t("management.activityLogs.table.action")}</th>
          <th>{t("management.activityLogs.table.entity")}</th>
          <th>{t("management.activityLogs.table.description")}</th>
          <th>{t("management.activityLogs.table.user")}</th>
        </tr>
      </thead>
      <tbody>
        {logs.map((log) => (
          <LogRow key={log.id} log={log} open={openId === log.id} onToggle={() => setOpenId(openId === log.id ? null : log.id)} />
        ))}
      </tbody>
    </table>
  );
}

function State({ icon: Icon, tone, title, children }: { icon: LucideIcon; tone?: "alert"; title: string; children?: ReactNode }) {
  return (
    <div className="ma-state" data-tone={tone}>
      <span className="ma-state-icon">
        <Icon size={26} />
      </span>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
    </div>
  );
}

function LoadingRows() {
  return (
    <div className="ma-loading" aria-busy="true">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i}>
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-7 w-24 rounded-full" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="h-8 w-8 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export default function ManagementActivityLogs() {
  const { t, i18n } = useTranslation();
  const labels = useLabels();
  const { hasPermission, isLoading: permissionsLoading } = usePermissions();
  const search = useSearch();

  // The shop activity feed links here with ?entityType=shop.
  const [entityType, setEntityType] = useState(() => new URLSearchParams(search).get("entityType") || "all");
  const [activityType, setActivityType] = useState("all");
  const [timeRange, setTimeRange] = useState<TimeRange>("30d");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [page, setPage] = useState(0);

  useEffect(() => {
    const query = searchQuery.trim();
    if (query === activeSearch) return;
    const timer = setTimeout(() => {
      setActiveSearch(query);
      setPage(0);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchQuery, activeSearch]);

  const span = useMemo(() => {
    const end = Date.now();
    return { startTime: new Date(end - RANGE_MS[timeRange]).toISOString(), endTime: new Date(end).toISOString() };
  }, [timeRange]);

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    if (activeSearch) params.set("q", activeSearch);
    if (entityType !== "all") params.set("entityType", entityType);
    if (activityType !== "all") params.set("activityType", activityType);
    params.set("limit", String(PAGE_SIZE));
    params.set("offset", String(page * PAGE_SIZE));
    params.set("startTime", span.startTime);
    params.set("endTime", span.endTime);
    return params.toString();
  }, [activeSearch, entityType, activityType, page, span]);

  const mode = activeSearch ? "search" : "filter";
  const logsQuery = useQuery<LogsResponse>({
    queryKey: ["activity-logs", "page", mode, queryString],
    queryFn: async () => {
      const path = mode === "search" ? "/api/activity-logs/search" : "/api/activity-logs";
      const res = await apiRequest("GET", `${path}?${queryString}`);
      return res.json();
    },
    staleTime: 30 * 1000,
  });

  const { data: stats } = useQuery<StatsResponse>({
    queryKey: ["activity-logs", "stats", span.startTime, span.endTime],
    queryFn: async () => {
      const res = await apiRequest(
        "GET",
        `/api/activity-logs/stats?startTime=${encodeURIComponent(span.startTime)}&endTime=${encodeURIComponent(span.endTime)}`,
      );
      return res.json();
    },
    staleTime: 60 * 1000,
  });

  const { data, isLoading, error } = logsQuery;
  const logs = data?.logs ?? [];
  const total = data?.pagination?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const filtered = entityType !== "all" || activityType !== "all" || activeSearch !== "" || timeRange !== "30d";
  const number = (value: number) => value.toLocaleString(i18n.language);

  const forbidden = error instanceof Error && error.message?.startsWith("403:");
  if (permissionsLoading) return null;
  if (forbidden || !hasPermission("activity.view")) {
    return (
      <div className="mg-activity">
        <div className="ma-panel">
          <State icon={ShieldAlert} tone="alert" title={t("management.activityLogs.accessDenied")}>
            {t("management.activityLogs.accessDeniedDesc")}
          </State>
        </div>
      </div>
    );
  }

  const pick = (set: (value: string) => void) => (value: string) => {
    set(value);
    setPage(0);
  };
  const clearFilters = () => {
    setSearchQuery("");
    setActiveSearch("");
    setEntityType("all");
    setActivityType("all");
    setTimeRange("30d");
    setPage(0);
  };

  return (
    <div className="mg-activity">
      <Summary stats={stats} range={timeRange} />

      <div className="ma-toolbar">
        <h2 className="ma-heading">
          <Activity className="h-4 w-4" />
          {t("management.activityLogs.title")}
          {data?.pagination && <span className="ma-count">{number(total)}</span>}
        </h2>
        {filtered && (
          <button type="button" className="ma-clear" onClick={clearFilters}>
            <X size={15} />
            {t("management.activityLogs.clearFilters")}
          </button>
        )}
      </div>

      <div className="ma-filters">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            aria-label={t("management.activityLogs.searchPlaceholder")}
            placeholder={t("management.activityLogs.searchPlaceholder")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              setActiveSearch(searchQuery.trim());
              setPage(0);
            }}
            className="pl-10"
          />
        </div>
        <div className="flex gap-2">
          <Select value={entityType} onValueChange={pick(setEntityType)}>
            <SelectTrigger aria-label={t("management.activityLogs.table.entity")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="ct-pop">
              <SelectItem value="all">{t("management.activityLogs.allEntities")}</SelectItem>
              {ENTITY_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {labels.entity(type)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={activityType} onValueChange={pick(setActivityType)}>
            <SelectTrigger aria-label={t("management.activityLogs.table.action")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="ct-pop">
              <SelectItem value="all">{t("management.activityLogs.allActions")}</SelectItem>
              {ACTIVITY_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {labels.action(type)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={timeRange} onValueChange={pick((value) => setTimeRange(value as TimeRange))}>
            <SelectTrigger aria-label={t("management.activityLogs.timeRange")}>
              <Calendar className="h-4 w-4 shrink-0 opacity-60" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="ct-pop">
              {TIME_RANGES.map((range) => (
                <SelectItem key={range} value={range}>
                  {t(`management.activityLogs.timeRanges.${range}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="ma-panel">
        {isLoading ? (
          <LoadingRows />
        ) : error ? (
          <State icon={Activity} tone="alert" title={t("management.activityLogs.errorLoading")} />
        ) : logs.length === 0 ? (
          <State icon={Activity} title={t("management.activityLogs.noResults")}>
            {filtered ? t("management.activityLogs.noResultsFiltered") : t("management.activityLogs.noResultsEmpty")}
          </State>
        ) : (
          <LogTable logs={logs} />
        )}
      </div>

      {!isLoading && !error && total > 0 && (
        <nav className="ma-pager" aria-label={t("management.activityLogs.pagination.label")}>
          <p>
            {t("management.activityLogs.pagination.range", {
              from: number(page * PAGE_SIZE + 1),
              to: number(Math.min((page + 1) * PAGE_SIZE, total)),
              total: number(total),
            })}
          </p>
          <div>
            <button
              type="button"
              aria-label={t("management.activityLogs.pagination.previous")}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
            >
              <ChevronLeft size={17} />
            </button>
            <span>
              {t("management.activityLogs.pagination.pageOf", { page: number(page + 1), total: number(totalPages) })}
            </span>
            <button
              type="button"
              aria-label={t("management.activityLogs.pagination.next")}
              onClick={() => setPage((p) => p + 1)}
              disabled={!data?.pagination?.hasMore}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}
