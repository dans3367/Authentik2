import type { ReactNode } from "react";
import { AlertCircle, CheckCircle2, XCircle, type LucideIcon } from "lucide-react";
import "./contact.css";

// Shared pieces for /contacts/view/:id and /contacts/edit/:id.

export type ContactStatus = "active" | "unsubscribed" | "bounced" | "pending" | "suppressed";

const statusMeta: Record<ContactStatus, { icon: LucideIcon; label: string }> = {
  active: { icon: CheckCircle2, label: "Active" },
  unsubscribed: { icon: XCircle, label: "Unsubscribed" },
  bounced: { icon: AlertCircle, label: "Bounced" },
  suppressed: { icon: AlertCircle, label: "Suppressed" },
  pending: { icon: AlertCircle, label: "Pending" },
};

export function StatusPill({ status }: { status: ContactStatus }) {
  const meta = statusMeta[status] ?? { icon: AlertCircle, label: status };
  const Icon = meta.icon;
  return (
    <span className="cv-status" data-status={status}>
      <Icon size={14} />
      {meta.label}
    </span>
  );
}

export function Panel({
  icon: Icon,
  title,
  tone,
  aside,
  children,
}: {
  icon: LucideIcon;
  title: string;
  tone?: "blue" | "green" | "lilac" | "peach";
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="cv-panel" data-tone={tone}>
      <header>
        <h2>
          <span className="ct-icon">
            <Icon size={18} />
          </span>
          {title}
        </h2>
        {aside}
      </header>
      {children}
    </section>
  );
}

/** Display text for a custom field value, following its type and mask. */
export function formatCustomField(cf: any) {
  const mask = cf.mask;
  if (cf.fieldType === "number") {
    if (mask === "currency") {
      return `$${Number(cf.value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    if (mask === "percentage") return `${Number(cf.value).toLocaleString()}%`;
    if (mask === "phone_with_area" || mask === "phone_no_area") return cf.value; // Already stored as formatted string
    return Number(cf.value).toLocaleString();
  }
  if (cf.fieldType === "date") {
    if (mask === "time_only") {
      // Format time value (HH:MM) to 12h display
      const [h, m] = cf.value.split(":");
      const hour = parseInt(h, 10);
      return `${hour % 12 || 12}:${m} ${hour >= 12 ? "PM" : "AM"}`;
    }
    if (mask === "date_time") {
      return new Date(cf.value).toLocaleString("en-US", { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
    }
    return new Date(cf.value).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
  }
  if (cf.fieldType === "boolean") return cf.value === "true" ? "Yes" : "No";
  return cf.value;
}
