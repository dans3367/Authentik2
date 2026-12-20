import { useState } from "react";
import {
  AlertTriangle,
  Calendar,
  CheckCircle,
  Clock,
  Download,
  Eye,
  Filter,
  Mail,
  MonitorSmartphone,
  MousePointer,
  Target,
  TrendingDown,
  TrendingUp,
  Trophy,
  Users,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  BarChart,
  Bar,
  PieChart as RechartsPieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Area,
  AreaChart,
} from "recharts";
import { TaskyPage } from "@/components/TaskyPage";
import { EmailAnalyticsIllustration } from "@/components/tasky-illustrations";
import { Legend, Panel, PIE_COLORS, SERIES, axisProps, chartGrid, tooltipProps } from "@/components/tasky-charts";
import "./email-analytics.css";

// Sample figures: this page is not wired to live data yet.
const emailPerformanceData = [
  { date: "Jul 23", sent: 1250, opened: 875, clicked: 312 },
  { date: "Jul 24", sent: 1890, opened: 1323, clicked: 478 },
  { date: "Jul 25", sent: 980, opened: 686, clicked: 245 },
  { date: "Jul 26", sent: 2100, opened: 1470, clicked: 525 },
  { date: "Jul 27", sent: 1560, opened: 1092, clicked: 390 },
  { date: "Jul 28", sent: 1780, opened: 1246, clicked: 445 },
  { date: "Jul 29", sent: 2200, opened: 1540, clicked: 550 },
];

const deviceData = [
  { name: "Desktop", value: 45, color: PIE_COLORS[0] },
  { name: "Mobile", value: 38, color: PIE_COLORS[1] },
  { name: "Tablet", value: 12, color: PIE_COLORS[2] },
  { name: "Other", value: 5, color: SERIES.total },
];

const topCampaigns = [
  { name: "Summer Sale Announcement", sent: 5420, openRate: 68.5, clickRate: 24.3, revenue: "$12,450" },
  { name: "Q2 Product Launch", sent: 4200, openRate: 72.1, clickRate: 28.7, revenue: "$18,920" },
  { name: "Newsletter - July Edition", sent: 8900, openRate: 45.2, clickRate: 12.8, revenue: "$3,200" },
  { name: "Customer Appreciation", sent: 3500, openRate: 61.4, clickRate: 19.5, revenue: "$7,890" },
];

const engagementByHour = [
  { hour: "12AM", opens: 120 },
  { hour: "2AM", opens: 80 },
  { hour: "4AM", opens: 95 },
  { hour: "6AM", opens: 220 },
  { hour: "8AM", opens: 580 },
  { hour: "10AM", opens: 890 },
  { hour: "12PM", opens: 750 },
  { hour: "2PM", opens: 920 },
  { hour: "4PM", opens: 1100 },
  { hour: "6PM", opens: 850 },
  { hour: "8PM", opens: 680 },
  { hour: "10PM", opens: 420 },
];

export default function EmailAnalytics() {
  const [dateRange, setDateRange] = useState("last7days");
  const [campaignFilter, setCampaignFilter] = useState("all");

  const metrics: { title: string; value: string; change: string; up: boolean; icon: LucideIcon }[] = [
    { title: "Total Emails Sent", value: "23,847", change: "+12.5%", up: true, icon: Mail },
    { title: "Average Open Rate", value: "58.3%", change: "+3.2%", up: true, icon: Eye },
    { title: "Average Click Rate", value: "21.7%", change: "-1.8%", up: false, icon: MousePointer },
    { title: "Total Revenue", value: "$42,460", change: "+18.9%", up: true, icon: TrendingUp },
  ];
  const goals = [
    { label: "Open Rate Goal", value: "58.3% / 60%", progress: 97.2, color: SERIES.sent },
    { label: "Click Rate Goal", value: "21.7% / 20%", progress: 100, color: SERIES.delivered },
    { label: "Revenue Goal", value: "$42.5k / $50k", progress: 85, color: SERIES.opened },
  ];

  return (
    <TaskyPage
      title="Email Analytics"
      titleTestId="text-email-analytics-title"
      illustration={<EmailAnalyticsIllustration />}
      intro="Track performance and insights from your email campaigns"
      className="email-analytics-page"
      actions={
        <>
          <div className="ct-controls">
            <Select value={dateRange} onValueChange={setDateRange}>
              <SelectTrigger className="ct-filter" aria-label="Date range">
                <Calendar size={16} />
                <SelectValue placeholder="Select date range" />
              </SelectTrigger>
              <SelectContent className="ct-pop">
                <SelectItem value="today">Today</SelectItem>
                <SelectItem value="last7days">Last 7 days</SelectItem>
                <SelectItem value="last30days">Last 30 days</SelectItem>
                <SelectItem value="last90days">Last 90 days</SelectItem>
                <SelectItem value="custom">Custom range</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <button className="nl-btn">
            <Download size={16} />
            Export Report
          </button>
        </>
      }
    >
      <div className="nl-summary ct-overview ea-metrics">
        {metrics.map(({ title, value, change, up, icon: Icon }) => (
          <section key={title}>
            <span className="ct-icon">
              <Icon size={21} />
            </span>
            <div>
              <h3>{title}</h3>
              <strong>{value}</strong>
              <span className="ea-change" data-up={up}>
                {up ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                {change} from last period
              </span>
            </div>
          </section>
        ))}
      </div>

      <div className="ea-stack">
        <Panel
          title="Email Performance Over Time"
          aside={
            <div className="ea-aside">
              <Legend
                items={[
                  { label: "Emails Sent", color: SERIES.sent },
                  { label: "Emails Opened", color: SERIES.opened },
                  { label: "Links Clicked", color: SERIES.clicked },
                ]}
              />
              <div className="ct-controls">
                <Select value={campaignFilter} onValueChange={setCampaignFilter}>
                  <SelectTrigger className="ct-filter" aria-label="Filter campaigns">
                    <Filter size={16} />
                    <SelectValue placeholder="Filter campaigns" />
                  </SelectTrigger>
                  <SelectContent className="ct-pop">
                    <SelectItem value="all">All Campaigns</SelectItem>
                    <SelectItem value="promotional">Promotional</SelectItem>
                    <SelectItem value="transactional">Transactional</SelectItem>
                    <SelectItem value="newsletter">Newsletter</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          }
        >
          <ResponsiveContainer width="100%" height={330}>
            <AreaChart data={emailPerformanceData} margin={{ top: 14, left: 0, right: 18, bottom: 4 }}>
              <defs>
                <linearGradient id="ea-wash" x1="0" x2="0" y1="0" y2="1">
                  <stop stopColor="#cfa5ff" stopOpacity=".6" />
                  <stop offset="1" stopColor="#eedcff" stopOpacity=".08" />
                </linearGradient>
              </defs>
              {chartGrid}
              <XAxis dataKey="date" {...axisProps} tickMargin={10} />
              <YAxis {...axisProps} width={46} />
              <Tooltip {...tooltipProps} cursor={{ stroke: "var(--nl-line)" }} />
              <Area type="monotone" dataKey="sent" name="Emails Sent" stroke={SERIES.sent} strokeWidth={2.5} fill="none" />
              <Area type="monotone" dataKey="opened" name="Emails Opened" stroke={SERIES.opened} strokeWidth={3} fill="url(#ea-wash)" />
              <Area type="monotone" dataKey="clicked" name="Links Clicked" stroke={SERIES.clicked} strokeWidth={2.5} fill="none" />
            </AreaChart>
          </ResponsiveContainer>
        </Panel>

        <div className="ea-pair">
          <Panel icon={MonitorSmartphone} title="Email Opens by Device">
            <div className="an-donut ea-donut">
              <div className="an-ring">
                <ResponsiveContainer width="100%" height={220}>
                  <RechartsPieChart>
                    <Pie
                      data={deviceData}
                      dataKey="value"
                      startAngle={90}
                      endAngle={-270}
                      innerRadius={68}
                      outerRadius={100}
                      paddingAngle={3}
                      stroke="none"
                    >
                      {deviceData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip {...tooltipProps} formatter={(value) => `${value}%`} />
                  </RechartsPieChart>
                </ResponsiveContainer>
                <div>
                  <strong>{deviceData[0].value}%</strong>
                  {deviceData[0].name}
                </div>
              </div>
              <ul>
                {deviceData.map((device) => (
                  <li key={device.name}>
                    <i style={{ background: device.color }} />
                    <span>{device.name}</span>
                    <b>{device.value}%</b>
                  </li>
                ))}
              </ul>
            </div>
          </Panel>

          <Panel icon={Clock} title="Best Time to Send">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={engagementByHour} margin={{ top: 8, left: 0, right: 8, bottom: 4 }}>
                {chartGrid}
                <XAxis dataKey="hour" {...axisProps} tickMargin={8} interval="preserveStartEnd" />
                <YAxis {...axisProps} width={42} />
                <Tooltip {...tooltipProps} />
                <Bar dataKey="opens" name="Opens" fill={SERIES.opened} radius={[8, 8, 8, 8]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
            <p className="ea-note">
              <Clock size={16} />
              <span>
                <strong>Peak engagement:</strong> 2PM - 5PM (your timezone)
              </span>
            </p>
          </Panel>
        </div>

        <Panel icon={Trophy} title="Top Performing Campaigns">
          <div className="ea-campaigns" role="table" aria-label="Top Performing Campaigns">
            <div className="ea-row ea-head" role="row">
              <span role="columnheader">Campaign</span>
              <span role="columnheader">Emails Sent</span>
              <span role="columnheader">Open Rate</span>
              <span role="columnheader">Click Rate</span>
              <span role="columnheader">Revenue</span>
              <span role="columnheader" className="sr-only">Actions</span>
            </div>
            {topCampaigns.map((campaign) => (
              <div key={campaign.name} className="ea-row" role="row">
                <strong role="cell">{campaign.name}</strong>
                <span role="cell" data-label="Emails Sent">{campaign.sent.toLocaleString()}</span>
                <span role="cell" data-label="Open Rate">
                  <b className="ea-pill" data-tone="green">{campaign.openRate}%</b>
                </span>
                <span role="cell" data-label="Click Rate">
                  <b className="ea-pill" data-tone="blue">{campaign.clickRate}%</b>
                </span>
                <span role="cell" data-label="Revenue">
                  <b className="ea-pill" data-tone="lilac">{campaign.revenue}</b>
                </span>
                <span role="cell">
                  <button className="nl-btn ea-details">View Details</button>
                </span>
              </div>
            ))}
          </div>
        </Panel>

        <div className="ea-trio">
          <Panel icon={CheckCircle} title="Delivery Status">
            <ul className="ea-list">
              <li>
                <span><CheckCircle size={16} className="ea-ok" />Delivered</span>
                <b>94.2%</b>
              </li>
              <li>
                <span><AlertTriangle size={16} className="ea-warn" />Bounced</span>
                <b>3.1%</b>
              </li>
              <li>
                <span><XCircle size={16} className="ea-bad" />Failed</span>
                <b>2.7%</b>
              </li>
            </ul>
          </Panel>

          <Panel icon={Users} title="Subscriber Growth">
            <ul className="ea-list">
              <li>
                <span>New Subscribers</span>
                <b className="ea-ok">+342</b>
              </li>
              <li>
                <span>Unsubscribes</span>
                <b className="ea-bad">-48</b>
              </li>
              <li>
                <span>Net Growth</span>
                <b>+294</b>
              </li>
              <li className="ea-total">
                <span>Growth Rate</span>
                <b className="ea-pill" data-tone="green">+8.7%</b>
              </li>
            </ul>
          </Panel>

          <Panel icon={Target} title="Campaign Goals">
            <div className="ea-goals">
              {goals.map((goal) => (
                <div key={goal.label}>
                  <p>
                    <span>{goal.label}</span>
                    <b>{goal.value}</b>
                  </p>
                  <div
                    className="ea-bar"
                    role="progressbar"
                    aria-label={goal.label}
                    aria-valuenow={Math.round(goal.progress)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <i style={{ width: `${goal.progress}%`, background: goal.color }} />
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </div>
    </TaskyPage>
  );
}
