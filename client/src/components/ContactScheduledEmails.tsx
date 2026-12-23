import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Loader2, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Panel } from "@/pages/email-contacts/contact-ui";

interface UpcomingEmail {
  id: string;
  kind: "scheduled" | "yearly";
  subject: string;
  sendAt: string;
  timezone?: string | null;
}

/** Emails still to be sent to a contact: one-time and yearly, soonest first. */
export default function ContactScheduledEmails({
  contactId,
  canCancel,
}: {
  contactId: string;
  canCancel: boolean;
}) {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const load = async (kind: UpcomingEmail["kind"]) =>
    (await apiRequest("GET", `/api/email-contacts/${contactId}/${kind}`)).json();
  const scheduled = useQuery<{ scheduled: any[] }>({
    queryKey: ["/api/email-contacts", contactId, "scheduled"],
    queryFn: () => load("scheduled"),
    refetchOnMount: "always",
  });
  const yearly = useQuery<{ yearly: any[] }>({
    queryKey: ["/api/email-contacts", contactId, "yearly"],
    queryFn: () => load("yearly"),
    refetchOnMount: "always",
  });

  // Sent emails can keep an open status, so the send time decides what is still upcoming.
  const now = Date.now();
  const emails: UpcomingEmail[] = [
    ...(scheduled.data?.scheduled ?? [])
      .filter((item) => new Date(item.scheduledAt).getTime() > now)
      .map((item) => ({
        id: item.id,
        kind: "scheduled" as const,
        subject: item.subject,
        sendAt: item.scheduledAt,
        timezone: item.metadata?.timezone,
      })),
    ...(yearly.data?.yearly ?? []).map((item) => ({
      id: item.id,
      kind: "yearly" as const,
      subject: item.subject,
      sendAt: item.nextSendAt,
      timezone: item.timezone,
    })),
  ].sort((a, b) => new Date(a.sendAt).getTime() - new Date(b.sendAt).getTime());

  const cancelMutation = useMutation({
    mutationFn: (email: UpcomingEmail) =>
      apiRequest("DELETE", `/api/email-contacts/${contactId}/${email.kind}/${email.id}`),
    onSuccess: (_response, email) => {
      queryClient.invalidateQueries({ queryKey: ["/api/email-contacts", contactId, email.kind] });
      queryClient.invalidateQueries({ queryKey: ["/api/scheduled-emails/upcoming"] });
      toast({ title: t("contactDrawer.scheduled.cancelled") });
    },
    onError: (error: Error) => {
      toast({
        title: t("contactDrawer.scheduled.cancelError"),
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const formatSendAt = ({ sendAt, timezone }: UpcomingEmail) =>
    new Date(sendAt).toLocaleString(i18n.language, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: timezone || undefined,
      timeZoneName: "short",
    });

  const isLoading = scheduled.isLoading || yearly.isLoading;
  const isError = scheduled.isError || yearly.isError;

  return (
    <Panel
      icon={CalendarClock}
      title={t("contactDrawer.scheduled.title")}
      aside={
        emails.length > 0 && (
          <Link href={`/contacts/view/${contactId}/scheduled`} className="cd-btn" data-variant="small">
            {t("contactDrawer.scheduled.viewAll")}
          </Link>
        )
      }
    >
      {emails.length > 0 && (
        <ul className="cd-emails">
          {emails.map((email) => {
            const subject = email.subject || t("contactDrawer.scheduled.noSubject");
            const isCancelling = cancelMutation.isPending && cancelMutation.variables?.id === email.id;
            return (
              <li key={email.id}>
                <div>
                  <strong>{subject}</strong>
                  <time dateTime={email.sendAt}>
                    {email.kind === "yearly" && `${t("contactDrawer.scheduled.everyYear")} · `}
                    {formatSendAt(email)}
                  </time>
                </div>
                {canCancel && (
                  <button
                    type="button"
                    aria-label={t("contactDrawer.scheduled.cancel", { subject })}
                    title={t("contactDrawer.scheduled.cancel", { subject })}
                    disabled={cancelMutation.isPending}
                    onClick={() => {
                      if (window.confirm(t(`contactDrawer.scheduled.confirm.${email.kind}`, { subject }))) {
                        cancelMutation.mutate(email);
                      }
                    }}
                  >
                    {isCancelling ? <Loader2 size={16} className="animate-spin" /> : <X size={16} />}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {isLoading ? (
        <p className="cv-muted" role="status">{t("contactDrawer.scheduled.loading")}</p>
      ) : isError ? (
        <p className="cv-muted" role="alert">{t("contactDrawer.scheduled.loadError")}</p>
      ) : emails.length === 0 && (
        <p className="cv-muted">{t("contactDrawer.scheduled.empty")}</p>
      )}
    </Panel>
  );
}
