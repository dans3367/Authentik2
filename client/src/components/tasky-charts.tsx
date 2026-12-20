import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { CartesianGrid } from "recharts";
// The panel, legend and chart text styles (.an-*) live with /analytics.
import "@/pages/analytics.css";

// Series colours from the Tasky charts (newsletter insights and devices).
export const SERIES = {
  sent: "#7faef0",
  delivered: "#3f995a",
  opened: "#9259db",
  clicked: "#f28d46",
  bounced: "#e5566f",
  total: "#a0a5b8",
};
export const PIE_COLORS = ["#9259db", "#7faef0", "#f28d46", "#3f995a", "#e5566f", "#d8a520"];

export const axisProps = {
  axisLine: false,
  tickLine: false,
  tick: { fontSize: 12, fill: "var(--nl-muted)" },
} as const;
export const tooltipProps = {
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
export const chartGrid = <CartesianGrid vertical={false} stroke="var(--nl-line)" strokeDasharray="4 5" />;

export function Legend({ items }: { items: { label: string; color: string }[] }) {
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

export function Panel({
  icon: Icon,
  title,
  aside,
  className,
  children,
}: {
  icon?: LucideIcon;
  title: string;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={className ? `an-panel ${className}` : "an-panel"}>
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
