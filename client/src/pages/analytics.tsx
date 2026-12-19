import { useState, useMemo, useCallback, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BarChart3,
  Mail,
  Eye,
  MousePointer,
  Calendar as CalendarIcon,
  Search,
  Newspaper,
  ClipboardList,
  Megaphone,
  AlertTriangle,
  Check,
  CheckCircle,
  XCircle,
  UserMinus,
  FileText,
  Loader2,
  type LucideIcon,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Area,
  AreaChart,
  PieChart as RechartsPieChart,
  Pie,
  Cell,
} from "recharts";
import { AudienceHeader } from "@/components/Audience";
import "./analytics.css";

interface AnalyticsItem {
  id: string;
  title: string;
  itemType: "newsletter" | "form" | "promotion";
  status?: string;
  sentAt?: string | null;
  createdAt?: string;
  recipientCount?: number;
  category?: string;
  isActive?: boolean;
  responseCount?: number;
  type?: string;
  usageCount?: number;
}

interface SelectedItem {
  id: string;
  type: "newsletter" | "form" | "promotion";
}

interface AnalyticsResult {
  summary: {
    totalSent: number;
    totalDelivered: number;
    totalOpened: number;
    totalClicked: number;
    totalBounced: number;
    totalFailed: number;
    totalUnsubscribed: number;
    totalFormResponses: number;
    openRate: number;
    clickRate: number;
    bounceRate: number;
  };
  newsletters: {
    totalSent: number;
    totalDelivered: number;
    totalOpened: number;
    totalUniqueOpens: number;
    totalClicked: number;
    totalUniqueClicks: number;
    totalBounced: number;
    totalFailed: number;
    totalUnsubscribed: number;
    totalSuppressed: number;
    perNewsletter: Array<{
      id: string;
      title: string;
      subject: string;
      sentAt: string | null;
      sent: number;
      delivered: number;
      opened: number;
      uniqueOpens: number;
      clicked: number;
      uniqueClicks: number;
      bounced: number;
      failed: number;
      unsubscribed: number;
      suppressed: number;
      openRate: number;
      clickRate: number;
    }>;
  };
  forms: {
    totalResponses: number;
    perForm: Array<{
      id: string;
      title: string;
      category: string;
      responsesInRange: number;
      totalResponses: number;
    }>;
  };
  promotions: {
    totalSent: number;
    totalDelivered: number;
    totalOpened: number;
    totalBounced: number;
    perPromotion: Array<{
      id: string;
      title: string;
      type: string;
      usageCount: number;
      sent: number;
      delivered: number;
      opened: number;
      bounced: number;
      openRate: number;
    }>;
  };
  timeline: Array<{
    date: string;
    sent: number;
    delivered: number;
    opened: number;
    clicked: number;
    bounced: number;
  }>;
  dateRange: { start: string; end: string };
}


type ItemType = AnalyticsItem["itemType"];

const TYPE_ICONS: Record<ItemType, LucideIcon> = {
  newsletter: Newspaper,
  form: ClipboardList,
  promotion: Megaphone,
};

const TYPE_TABS = [
  { value: "all", label: "All" },
  { value: "newsletter", label: "Newsletters" },
  { value: "form", label: "Forms" },
  { value: "promotion", label: "Promos" },
] as const;

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function formatShortDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function truncate(text: string, length: number) {
  return text.length > length ? text.substring(0, length) + "..." : text;
}

const PRESET_RANGES = [
  { label: "7 days", days: 7 },
  { label: "30 days", days: 30 },
  { label: "90 days", days: 90 },
  { label: "6 months", days: 180 },
  { label: "12 months", days: 365 },
] as const;

// Series colours from the Tasky charts (newsletter insights and devices).
const SERIES = {
  sent: "#7faef0",
  delivered: "#3f995a",
  opened: "#9259db",
  clicked: "#f28d46",
  bounced: "#e5566f",
  total: "#a0a5b8",
};
const PIE_COLORS = ["#9259db", "#7faef0", "#f28d46", "#3f995a", "#e5566f", "#d8a520"];

const axisProps = {
  axisLine: false,
  tickLine: false,
  tick: { fontSize: 12, fill: "var(--nl-muted)" },
} as const;
const tooltipProps = {
  contentStyle: {
    background: "var(--nl-ink)",
    color: "var(--nl-panel)",
    fontSize: 13,
    border: 0,
    borderRadius: 15,
    boxShadow: "0 12px 28px -12px #14151c66",
  },
  itemStyle: { color: "var(--nl-panel)" },
  cursor: { fill: "var(--nl-surface)" },
};
const grid = <CartesianGrid vertical={false} stroke="var(--nl-line)" strokeDasharray="4 5" />;

function AnalyticsArt() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 96 72"
      strokeWidth="2.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      <g stroke="#17171d" transform="rotate(-7 47 38)">
        <rect x="14" y="12" width="66" height="50" rx="8" fill="#ffe8ce" />
        <rect x="24" y="38" width="9" height="16" rx="2" fill="#b9d8ff" />
        <rect x="38" y="31" width="9" height="23" rx="2" fill="#c7b2ff" />
        <rect x="52" y="42" width="9" height="12" rx="2" fill="#ff98b2" />
        <rect x="66" y="26" width="9" height="28" rx="2" fill="#a8edbf" />
        <path d="M24 28l15-8 14 6 18-9" />
      </g>
      <path stroke="currentColor" d="M9 10v11M3.5 15.5h11M84 7l2-6m4 13 6-3M6 58l6-3" />
      <path stroke="#17171d" d="m86 46 3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#ffdf72" />
    </svg>
  );
}

function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="an-legend">
      {items.map(({ label, color }) => (
        <span key={label}>
          <i style={{ background: color }} />
          {label}
        </span>
      ))}
    </div>
  );
}

function Panel({
  icon: Icon,
  title,
  aside,
  children,
}: {
  icon?: LucideIcon;
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="an-panel">
      <div className="an-panel-head">
        <h2>
          {Icon && (
            <span>
              <Icon size={17} />
            </span>
          )}
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function DateButton({
  date,
  onSelect,
  disabled,
  align,
}: {
  date: Date;
  onSelect: (date: Date) => void;
  disabled: { before?: Date; after?: Date };
  align: "start" | "end";
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className="an-date">
        <CalendarIcon size={15} />
        {formatDate(date)}
      </PopoverTrigger>
      <PopoverContent className="ct-pop w-auto rounded-2xl p-0" align={align}>
        <Calendar
          selected={date}
          onSelect={(d) => {
            if (d) onSelect(d);
            setOpen(false);
          }}
          disabled={disabled}
        />
      </PopoverContent>
    </Popover>
  );
}

export default function AnalyticsPage() {
  const [selectedItems, setSelectedItems] = useState<SelectedItem[]>([]);
  const [startDate, setStartDate] = useState<Date>(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000));
  const [endDate, setEndDate] = useState<Date>(new Date());
  const [presetDays, setPresetDays] = useState<number | null>(30);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<"all" | ItemType>("all");

  // Fetch available items
  const { data: itemsData, isLoading: itemsLoading } = useQuery({
    queryKey: ["/api/analytics/items"],
    queryFn: async () => {
      const res = await fetch("/api/analytics/items", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch analytics items");
      return res.json();
    },
  });

  // Fetch aggregated analytics
  const { data: analyticsData, isFetching } = useQuery<AnalyticsResult>({
    queryKey: ["/api/analytics/aggregate", selectedItems, startDate.toISOString(), endDate.toISOString()],
    queryFn: async () => {
      const res = await fetch("/api/analytics/aggregate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          selectedItems: selectedItems.map((i) => ({ id: i.id, type: i.type })),
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
        }),
      });
      if (!res.ok) throw new Error("Failed to fetch analytics");
      return res.json();
    },
    enabled: selectedItems.length > 0,
  });

  // Flatten all items for the selection list
  const allItems: AnalyticsItem[] = useMemo(() => {
    if (!itemsData) return [];
    return [
      ...(itemsData.newsletters || []),
      ...(itemsData.forms || []),
      ...(itemsData.promotions || []),
    ];
  }, [itemsData]);

  const filteredItems = useMemo(() => {
    let items = allItems;
    if (activeTab !== "all") {
      items = items.filter((i) => i.itemType === activeTab);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      items = items.filter((i) => i.title.toLowerCase().includes(q));
    }
    return items;
  }, [allItems, activeTab, searchQuery]);

  const isSelected = useCallback(
    (id: string) => selectedItems.some((s) => s.id === id),
    [selectedItems]
  );

  const toggleItem = useCallback((item: AnalyticsItem) => {
    setSelectedItems((prev) => {
      if (prev.some((s) => s.id === item.id)) {
        return prev.filter((s) => s.id !== item.id);
      }
      return [...prev, { id: item.id, type: item.itemType }];
    });
  }, []);

  const selectAllFiltered = useCallback(() => {
    const newItems = filteredItems
      .filter((i) => !selectedItems.some((s) => s.id === i.id))
      .map((i) => ({ id: i.id, type: i.itemType }));
    setSelectedItems((prev) => [...prev, ...newItems]);
  }, [filteredItems, selectedItems]);

  const deselectAllFiltered = useCallback(() => {
    const filteredIds = new Set(filteredItems.map((i) => i.id));
    setSelectedItems((prev) => prev.filter((s) => !filteredIds.has(s.id)));
  }, [filteredItems]);

  const applyPresetRange = useCallback((days: number) => {
    setStartDate(new Date(Date.now() - days * 24 * 60 * 60 * 1000));
    setEndDate(new Date());
    setPresetDays(days);
  }, []);

  const getItemSubtitle = (item: AnalyticsItem) => {
    if (item.itemType === "newsletter") {
      if (item.sentAt) return `Sent ${formatDate(new Date(item.sentAt))}`;
      return item.status || "Draft";
    }
    if (item.itemType === "form") return item.category === "survey" ? "Survey" : "Intake Form";
    if (item.itemType === "promotion") return item.type || "Promotion";
    return "";
  };

  const summary = analyticsData?.summary;
  const hasNewsletters = selectedItems.some((i) => i.type === "newsletter");
  const hasForms = selectedItems.some((i) => i.type === "form");
  const hasPromotions = selectedItems.some((i) => i.type === "promotion");
  const hasEmail = hasNewsletters || hasPromotions;

  const metrics: { label: string; value: string; icon: LucideIcon; note?: string }[] = [
    ...(hasEmail
      ? [
          { label: "Total sent", value: summary?.totalSent?.toLocaleString() || "0", icon: Mail },
          {
            label: "Open rate",
            value: `${summary?.openRate || 0}%`,
            icon: Eye,
            note: `${summary?.totalOpened?.toLocaleString() || 0} opens`,
          },
          {
            label: "Click rate",
            value: `${summary?.clickRate || 0}%`,
            icon: MousePointer,
            note: `${summary?.totalClicked?.toLocaleString() || 0} clicks`,
          },
          {
            label: "Bounce rate",
            value: `${summary?.bounceRate || 0}%`,
            icon: AlertTriangle,
            note: `${summary?.totalBounced?.toLocaleString() || 0} bounces`,
          },
        ]
      : []),
    ...(hasForms
      ? [
          {
            label: "Form responses",
            value: summary?.totalFormResponses?.toLocaleString() || "0",
            icon: ClipboardList,
            note: "In selected date range",
          },
        ]
      : []),
  ];

  const newsletters = analyticsData?.newsletters.perNewsletter ?? [];
  const forms = analyticsData?.forms.perForm ?? [];
  const promotions = analyticsData?.promotions.perPromotion ?? [];
  const volume = newsletters.reduce((sum, n) => sum + n.sent, 0);
  const byVolume = [...newsletters].sort((a, b) => b.sent - a.sent);

  return (
    <div className="nl-width nl-page analytics-page">
      <AudienceHeader title="Analytics" illustration={<AnalyticsArt />}>
        {null}
      </AudienceHeader>

      <div className="an-layout">
        {/* Item selection */}
        <aside className="an-picker" aria-label="Select items">
          <div>
            <h2>Select items</h2>
            <p className="nl-caption">Choose newsletters, forms, or promotions to analyze</p>
          </div>

          <div className="an-range" role="group" aria-label="Date range">
            <h3>Date range</h3>
            <div className="an-presets">
              {PRESET_RANGES.map((p) => (
                <button
                  key={p.days}
                  aria-pressed={presetDays === p.days}
                  onClick={() => applyPresetRange(p.days)}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="an-dates">
              <DateButton
                date={startDate}
                align="start"
                disabled={{ after: endDate }}
                onSelect={(d) => {
                  setStartDate(d);
                  setPresetDays(null);
                }}
              />
              <span>to</span>
              <DateButton
                date={endDate}
                align="end"
                disabled={{ before: startDate, after: new Date() }}
                onSelect={(d) => {
                  setEndDate(d);
                  setPresetDays(null);
                }}
              />
            </div>
          </div>

          <div className="nl-switch an-types" role="group" aria-label="Item type">
            {TYPE_TABS.map((tab) => (
              <button
                key={tab.value}
                aria-pressed={activeTab === tab.value}
                onClick={() => setActiveTab(tab.value)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <label className="nl-search an-search">
            <Search size={16} />
            <input
              placeholder="Search items..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </label>

          <div className="an-select-bar">
            <span>
              <b>{selectedItems.length}</b> selected
            </span>
            <div>
              <button onClick={selectAllFiltered}>Select all</button>
              <button onClick={deselectAllFiltered}>Clear</button>
            </div>
          </div>

          <div className="an-items">
            {itemsLoading ? (
              [1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-14 w-full rounded-2xl" />)
            ) : filteredItems.length === 0 ? (
              <p className="nl-placeholder">No items found</p>
            ) : (
              filteredItems.map((item) => {
                const Icon = TYPE_ICONS[item.itemType] || FileText;
                return (
                  <button
                    key={item.id}
                    className="an-item"
                    data-type={item.itemType}
                    aria-pressed={isSelected(item.id)}
                    onClick={() => toggleItem(item)}
                  >
                    <span className="an-check">
                      <Check size={13} strokeWidth={3} />
                    </span>
                    <span className="an-type">
                      <Icon size={15} />
                    </span>
                    <span>
                      <strong>{item.title}</strong>
                      <small>{getItemSubtitle(item)}</small>
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Results */}
        <div className="an-results">
          {selectedItems.length === 0 ? (
            <div className="ct-empty">
              <span className="an-empty-icon">
                <BarChart3 size={26} />
              </span>
              <h2>No items selected</h2>
              <p>
                Select one or more newsletters, forms, or promotions from the left panel to view aggregated
                analytics.
              </p>
            </div>
          ) : isFetching && !analyticsData ? (
            <>
              <div className="an-skeletons">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-28 rounded-[26px]" />
                ))}
              </div>
              <Skeleton className="h-80 rounded-3xl" />
            </>
          ) : analyticsData ? (
            <>
              {isFetching && (
                <p className="an-updating" role="status">
                  <Loader2 size={15} className="animate-spin" />
                  Updating analytics...
                </p>
              )}

              {/* Summary metrics */}
              <div className="nl-summary ct-overview an-summary">
                {metrics.map(({ label, value, icon: Icon, note }) => (
                  <section key={label}>
                    <span className="ct-icon">
                      <Icon size={21} />
                    </span>
                    <div>
                      <h3>{label}</h3>
                      <strong>{value}</strong>
                      {note && <b>{note}</b>}
                    </div>
                  </section>
                ))}
              </div>

              {/* Delivery status */}
              {hasEmail && summary && summary.totalSent > 0 && (
                <ul className="an-stats">
                  {[
                    { label: "Delivered", value: summary.totalDelivered, icon: CheckCircle, color: SERIES.delivered },
                    { label: "Opened", value: summary.totalOpened, icon: Eye, color: SERIES.opened },
                    { label: "Clicked", value: summary.totalClicked, icon: MousePointer, color: SERIES.clicked },
                    { label: "Bounced", value: summary.totalBounced, icon: AlertTriangle, color: "#d77632" },
                    { label: "Failed", value: summary.totalFailed, icon: XCircle, color: SERIES.bounced },
                    { label: "Unsubscribed", value: summary.totalUnsubscribed, icon: UserMinus, color: SERIES.total },
                  ].map(({ label, value, icon: Icon, color }) => (
                    <li key={label}>
                      <Icon size={17} style={{ color }} />
                      <span>
                        {label}
                        <strong>{value.toLocaleString()}</strong>
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {/* Timeline */}
              {analyticsData.timeline && analyticsData.timeline.length > 0 && (
                <Panel
                  title="Performance over time"
                  aside={
                    <Legend
                      items={[
                        { label: "Sent", color: SERIES.sent },
                        { label: "Delivered", color: SERIES.delivered },
                        { label: "Opened", color: SERIES.opened },
                        { label: "Clicked", color: SERIES.clicked },
                      ]}
                    />
                  }
                >
                  <ResponsiveContainer width="100%" height={300}>
                    <AreaChart
                      data={analyticsData.timeline.map((d) => ({ ...d, date: formatShortDate(d.date) }))}
                      margin={{ top: 14, left: 0, right: 18, bottom: 4 }}
                    >
                      <defs>
                        <linearGradient id="an-wash" x1="0" x2="0" y1="0" y2="1">
                          <stop stopColor="#cfa5ff" stopOpacity=".6" />
                          <stop offset="1" stopColor="#eedcff" stopOpacity=".08" />
                        </linearGradient>
                      </defs>
                      {grid}
                      <XAxis dataKey="date" {...axisProps} minTickGap={22} tickMargin={10} />
                      <YAxis {...axisProps} width={42} allowDecimals={false} />
                      <Tooltip {...tooltipProps} cursor={{ stroke: "var(--nl-line)" }} />
                      <Area type="monotone" dataKey="sent" name="Sent" stroke={SERIES.sent} strokeWidth={2.5} fill="none" />
                      <Area
                        type="monotone"
                        dataKey="delivered"
                        name="Delivered"
                        stroke={SERIES.delivered}
                        strokeWidth={2.5}
                        strokeDasharray="7 5"
                        fill="none"
                      />
                      <Area
                        type="monotone"
                        dataKey="opened"
                        name="Opened"
                        stroke={SERIES.opened}
                        strokeWidth={3}
                        fill="url(#an-wash)"
                      />
                      <Area type="monotone" dataKey="clicked" name="Clicked" stroke={SERIES.clicked} strokeWidth={2.5} fill="none" />
                    </AreaChart>
                  </ResponsiveContainer>
                </Panel>
              )}

              {/* Newsletters */}
              {hasNewsletters && newsletters.length > 0 && (
                <Panel
                  icon={Newspaper}
                  title="Newsletter breakdown"
                  aside={
                    newsletters.length > 1 && (
                      <Legend
                        items={[
                          { label: "Sent", color: SERIES.sent },
                          { label: "Opened", color: SERIES.opened },
                          { label: "Clicked", color: SERIES.clicked },
                          { label: "Bounced", color: SERIES.bounced },
                        ]}
                      />
                    )
                  }
                >
                  {newsletters.length > 1 && (
                    <div className="an-chart">
                      <ResponsiveContainer width="100%" height={250}>
                        <BarChart
                          data={newsletters.map((n) => ({
                            name: truncate(n.title, 25),
                            Sent: n.sent,
                            Opened: n.uniqueOpens,
                            Clicked: n.uniqueClicks,
                            Bounced: n.bounced,
                          }))}
                          barGap={3}
                        >
                          {grid}
                          <XAxis dataKey="name" {...axisProps} tick={{ ...axisProps.tick, fontSize: 11 }} />
                          <YAxis {...axisProps} width={42} allowDecimals={false} />
                          <Tooltip {...tooltipProps} />
                          <Bar dataKey="Sent" fill={SERIES.sent} radius={[6, 6, 0, 0]} maxBarSize={26} />
                          <Bar dataKey="Opened" fill={SERIES.opened} radius={[6, 6, 0, 0]} maxBarSize={26} />
                          <Bar dataKey="Clicked" fill={SERIES.clicked} radius={[6, 6, 0, 0]} maxBarSize={26} />
                          <Bar dataKey="Bounced" fill={SERIES.bounced} radius={[6, 6, 0, 0]} maxBarSize={26} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}

                  <div className="an-table-wrap">
                    <table className="an-table">
                      <thead>
                        <tr>
                          <th>Newsletter</th>
                          <th>Sent</th>
                          <th>Delivered</th>
                          <th>Opens</th>
                          <th>Open rate</th>
                          <th>Clicks</th>
                          <th>Click rate</th>
                          <th>Bounced</th>
                        </tr>
                      </thead>
                      <tbody>
                        {newsletters.map((nl) => (
                          <tr key={nl.id}>
                            <td>
                              <div className="an-name">
                                <strong>{nl.title}</strong>
                                {nl.sentAt && <small>{formatDate(new Date(nl.sentAt))}</small>}
                              </div>
                            </td>
                            <td>{nl.sent.toLocaleString()}</td>
                            <td>{nl.delivered.toLocaleString()}</td>
                            <td>{nl.uniqueOpens.toLocaleString()}</td>
                            <td>
                              <span className="an-rate">{nl.openRate}%</span>
                            </td>
                            <td>{nl.uniqueClicks.toLocaleString()}</td>
                            <td>
                              <span className="an-rate">{nl.clickRate}%</span>
                            </td>
                            <td>{nl.bounced.toLocaleString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Panel>
              )}

              {/* Forms */}
              {hasForms && forms.length > 0 && (
                <Panel
                  icon={ClipboardList}
                  title="Form responses breakdown"
                  aside={
                    forms.length > 1 && (
                      <Legend
                        items={[
                          { label: "In range", color: SERIES.delivered },
                          { label: "All time", color: SERIES.total },
                        ]}
                      />
                    )
                  }
                >
                  {forms.length > 1 && (
                    <div className="an-chart">
                      <ResponsiveContainer width="100%" height={220}>
                        <BarChart
                          data={forms.map((f) => ({
                            name: truncate(f.title, 25),
                            "In range": f.responsesInRange,
                            "All time": f.totalResponses,
                          }))}
                          barGap={3}
                        >
                          {grid}
                          <XAxis dataKey="name" {...axisProps} tick={{ ...axisProps.tick, fontSize: 11 }} />
                          <YAxis {...axisProps} width={42} allowDecimals={false} />
                          <Tooltip {...tooltipProps} />
                          <Bar dataKey="In range" fill={SERIES.delivered} radius={[6, 6, 0, 0]} maxBarSize={30} />
                          <Bar dataKey="All time" fill={SERIES.total} radius={[6, 6, 0, 0]} maxBarSize={30} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}

                  <ul className="an-forms">
                    {forms.map((form) => (
                      <li key={form.id}>
                        <span className="an-type" data-type="form">
                          <ClipboardList size={17} />
                        </span>
                        <span>
                          <strong>{form.title}</strong>
                          <small>{form.category}</small>
                        </span>
                        <dl>
                          <div>
                            <dt>In range</dt>
                            <dd>{form.responsesInRange.toLocaleString()}</dd>
                          </div>
                          <div>
                            <dt>All time</dt>
                            <dd>{form.totalResponses.toLocaleString()}</dd>
                          </div>
                        </dl>
                      </li>
                    ))}
                  </ul>
                </Panel>
              )}

              {/* Promotions */}
              {hasPromotions && promotions.length > 0 && (
                <Panel icon={Megaphone} title="Promotion breakdown">
                  <div className="an-table-wrap">
                    <table className="an-table">
                      <thead>
                        <tr>
                          <th>Promotion</th>
                          <th>Used</th>
                          <th>Sent</th>
                          <th>Delivered</th>
                          <th>Opened</th>
                          <th>Open rate</th>
                          <th>Bounced</th>
                        </tr>
                      </thead>
                      <tbody>
                        {promotions.map((p) => (
                          <tr key={p.id}>
                            <td>
                              <div className="an-name">
                                <strong>{p.title}</strong>
                                <small>{p.type}</small>
                              </div>
                            </td>
                            <td>{p.usageCount.toLocaleString()}</td>
                            <td>{p.sent.toLocaleString()}</td>
                            <td>{p.delivered.toLocaleString()}</td>
                            <td>{p.opened.toLocaleString()}</td>
                            <td>
                              <span className="an-rate">{p.openRate}%</span>
                            </td>
                            <td>{p.bounced.toLocaleString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Panel>
              )}

              {/* Send volume share */}
              {hasNewsletters && newsletters.length > 1 && (
                <Panel title="Send volume distribution">
                  <div className="an-donut">
                    <div className="an-ring">
                      <ResponsiveContainer width="100%" height={220}>
                        <RechartsPieChart>
                          <Pie
                            data={byVolume.map((n) => ({ name: n.title, value: n.sent }))}
                            dataKey="value"
                            startAngle={90}
                            endAngle={-270}
                            innerRadius={68}
                            outerRadius={100}
                            paddingAngle={3}
                            stroke="none"
                          >
                            {byVolume.map((n, i) => (
                              <Cell key={n.id} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip {...tooltipProps} />
                        </RechartsPieChart>
                      </ResponsiveContainer>
                      <div>
                        <strong>{volume.toLocaleString()}</strong>
                        sent
                      </div>
                    </div>
                    <ul>
                      {byVolume.map((n, i) => (
                        <li key={n.id}>
                          <i style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                          <span>{n.title}</span>
                          <b>{volume ? Math.round((n.sent / volume) * 100) : 0}%</b>
                        </li>
                      ))}
                    </ul>
                  </div>
                </Panel>
              )}

              {/* No data in range */}
              {summary?.totalSent === 0 && summary?.totalFormResponses === 0 && (
                <div className="ct-empty">
                  <span className="an-empty-icon" data-tone="warn">
                    <AlertTriangle size={24} />
                  </span>
                  <h2>No data in this range</h2>
                  <p>
                    The selected items don't have analytics data within the chosen date range. Try expanding the
                    date range or selecting different items.
                  </p>
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
