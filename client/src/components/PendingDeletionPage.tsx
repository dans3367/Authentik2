import { useTranslation } from "react-i18next";
import logo from "@assets/logo.png";
import {
  useCancelAccountDeletion,
  useExportAccountData,
  useLogout,
  type DeletionStatus,
} from "@/hooks/useAuth";
import "./newsletter/newsletter.css";

/**
 * Replaces the app while the account is scheduled for deletion. The server refuses
 * everything else until then, so this is the only place the deletion can be cancelled.
 */
export function PendingDeletionPage({ status }: { status: DeletionStatus }) {
  const { t, i18n } = useTranslation();
  const cancelDeletion = useCancelAccountDeletion();
  const exportData = useExportAccountData();
  const logout = useLogout();

  const date = new Date(status.scheduledPurgeAt!).toLocaleDateString(i18n.language, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  // Failures already show a toast.
  const onCancel = () =>
    cancelDeletion.mutateAsync().then(() => window.location.reload(), () => {});
  const onExport = () => exportData.mutateAsync().catch(() => {});
  const onLogout = () => logout.mutateAsync().then(() => window.location.assign("/auth"));

  return (
    <main className="newsletter-shell flex min-h-dvh flex-col">
      <div className="nl-width py-5 md:py-7">
        <div className="nl-brand">
          <span aria-hidden style={{ maskImage: `url(${logo})` }} />
          Authentik
        </div>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center px-5 pt-8 pb-24 text-center">
        <h1 className="text-balance text-3xl font-extrabold tracking-[-0.055em] sm:text-5xl">
          {t("pendingDeletion.title")}
        </h1>
        <p className="mt-3 max-w-xl text-base text-[var(--nl-muted)]">
          {t("pendingDeletion.message", { date })}{" "}
          {t(status.canCancel ? "pendingDeletion.canCancel" : "pendingDeletion.askOwner")}
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          {status.canCancel && (
            <>
              <button
                type="button"
                className="nl-btn nl-primary"
                onClick={onCancel}
                disabled={cancelDeletion.isPending}
              >
                {t(cancelDeletion.isPending ? "pendingDeletion.cancelling" : "pendingDeletion.cancel")}
              </button>
              <button type="button" className="nl-btn" onClick={onExport} disabled={exportData.isPending}>
                {t(exportData.isPending ? "pendingDeletion.exporting" : "pendingDeletion.export")}
              </button>
            </>
          )}
          <button type="button" className="nl-btn" onClick={onLogout}>
            {t("pendingDeletion.logout")}
          </button>
        </div>
      </div>
    </main>
  );
}
