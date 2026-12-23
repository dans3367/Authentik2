import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Eye, MailCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { EmailPreviewDialog } from "@/components/email-dialog";
import { apiRequest } from "@/lib/queryClient";
import { Panel } from "@/pages/email-contacts/contact-ui";

interface SentEmail {
  id: string;
  subject: string;
  status: string;
  sentAt: string;
  hasContent: boolean;
}

const FIRST_PAGE = 5;
const PAGE = 20;
const MAX = 200; // Server limit

/** Emails already sent to a contact, newest first. Ones with saved content can be opened. */
export default function ContactSentEmails({ contactId }: { contactId: string }) {
  const { t, i18n } = useTranslation();
  const [limit, setLimit] = useState(FIRST_PAGE);
  const [selected, setSelected] = useState<SentEmail | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const { data, isLoading, isError, isFetching } = useQuery<{ emails: SentEmail[]; total: number }>({
    queryKey: ["/api/email-contacts", contactId, "sent", limit],
    queryFn: async () => (await apiRequest("GET", `/api/email-contacts/${contactId}/sent?limit=${limit}`)).json(),
    placeholderData: keepPreviousData,
    refetchOnMount: "always",
  });
  const content = useQuery<{ to: string; html: string }>({
    queryKey: ["/api/email-contacts", contactId, "sent", "content", selected?.id],
    queryFn: async () => (await apiRequest("GET", `/api/email-contacts/${contactId}/sent/${selected!.id}`)).json(),
    enabled: !!selected,
  });

  const emails = data?.emails ?? [];
  const canShowMore = emails.length < Math.min(data?.total ?? 0, MAX);
  const subjectOf = (email: SentEmail) => email.subject || t("contactDrawer.scheduled.noSubject");
  const formatSentAt = (email: SentEmail) =>
    new Date(email.sentAt).toLocaleString(i18n.language, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });

  return (
    <Panel icon={MailCheck} title={t("contactDrawer.sent.title")}>
      {emails.length > 0 && (
        <ul className="cd-emails">
          {emails.map((email) => (
            <li key={email.id}>
              <div>
                <strong>{subjectOf(email)}</strong>
                <time dateTime={email.sentAt}>
                  {formatSentAt(email)} · {t(`contactDrawer.sent.status.${email.status}`, { defaultValue: email.status })}
                </time>
              </div>
              {email.hasContent && (
                <button
                  type="button"
                  aria-label={t("contactDrawer.sent.view", { subject: subjectOf(email) })}
                  title={t("contactDrawer.sent.view", { subject: subjectOf(email) })}
                  onClick={() => {
                    setSelected(email);
                    setPreviewOpen(true);
                  }}
                >
                  <Eye size={16} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {emails.some((email) => !email.hasContent) && (
        <p className="cv-muted">{t("contactDrawer.sent.someWithoutContent")}</p>
      )}
      {canShowMore && (
        <button
          type="button"
          className="cd-btn cd-more"
          data-variant="small"
          disabled={isFetching}
          onClick={() => setLimit((current) => Math.min(current + PAGE, MAX))}
        >
          {t("contactDrawer.sent.showMore")}
        </button>
      )}
      {isLoading ? (
        <p className="cv-muted" role="status">{t("contactDrawer.sent.loading")}</p>
      ) : isError ? (
        <p className="cv-muted" role="alert">{t("contactDrawer.sent.loadError")}</p>
      ) : emails.length === 0 && (
        <p className="cv-muted">{t("contactDrawer.sent.empty")}</p>
      )}

      {selected && (
        <EmailPreviewDialog
          open={previewOpen}
          onOpenChange={setPreviewOpen}
          title={t("contactDrawer.sent.previewTitle")}
          description={t("contactDrawer.sent.previewDescription")}
          details={{
            [t("contactDrawer.sent.to")]: content.data?.to,
            [t("contactDrawer.sent.subject")]: subjectOf(selected),
            [t("contactDrawer.sent.date")]: formatSentAt(selected),
          }}
          html={content.data?.html}
          message={t(content.isError ? "contactDrawer.sent.contentError" : "contactDrawer.sent.contentLoading")}
        />
      )}
    </Panel>
  );
}
