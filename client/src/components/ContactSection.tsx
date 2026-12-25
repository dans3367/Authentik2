import type { HTMLAttributes, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** A titled block in the contact details sheet, laid out like the ones in AppointmentDetailsSheet. */
export function ContactSection({ icon: Icon, title, action, children }: {
  icon: LucideIcon;
  title: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3 border-t pt-4 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2">
          <Icon className="h-3.5 w-3.5" />
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A small label with its value below. */
export function ContactField({ label, className, children, ...props }: {
  label: ReactNode;
} & HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("min-w-0 space-y-1", className)} {...props}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="text-sm text-foreground">{children}</div>
    </div>
  );
}
