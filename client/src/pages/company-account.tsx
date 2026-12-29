import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import { useDeleteAccount, useCancelAccountDeletion, useExportAccountData, useDeletionStatus } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

export function CompanyAccount() {
  const { t } = useTranslation();
  const deleteAccountMutation = useDeleteAccount();
  const cancelDeletionMutation = useCancelAccountDeletion();
  const exportAccountMutation = useExportAccountData();
  const deletionStatusQuery = useDeletionStatus(true);
  const deletionStatus = deletionStatusQuery.data;
  const isAccountPendingDeletion = !!deletionStatus?.pending;
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteReason, setDeleteReason] = useState("");

  const onDeleteAccount = async () => {
    try {
      await deleteAccountMutation.mutateAsync({
        password: deletePassword,
        confirmText: deleteConfirmText,
        reason: deleteReason || undefined,
      });
      setShowDeleteDialog(false);
      setDeletePassword("");
      setDeleteConfirmText("");
      setDeleteReason("");
      // Refetch user/session so the app picks up the pending-deletion state
      // and the blocked-account screen renders.
      window.location.href = "/";
    } catch {
      // Error toast is shown by the mutation
    }
  };

  const onCancelDeletion = async () => {
    try {
      await cancelDeletionMutation.mutateAsync();
      window.location.reload();
    } catch {
      // Error toast is shown by the mutation
    }
  };

  const onExportAccount = async () => {
    try {
      await exportAccountMutation.mutateAsync();
    } catch {
      // Error toast is shown by the mutation
    }
  };

  return (
    <>
      <Card className="bg-white dark:bg-slate-950 border border-gray-200 dark:border-slate-800 shadow-sm">
        <CardHeader>
          <CardTitle className="text-xl font-semibold text-gray-900 dark:text-gray-50">
            {t('profile.danger.title')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Pending deletion banner — only shown if account is currently scheduled for deletion */}
          {isAccountPendingDeletion && deletionStatus?.scheduledPurgeAt && (
            <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-300 dark:border-amber-700/50 rounded-xl p-6 space-y-3">
              <div className="flex items-start space-x-3">
                <AlertTriangle className="w-6 h-6 text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-amber-900 dark:text-amber-200 mb-1">
                    Company account deletion scheduled
                  </h3>
                  <p className="text-sm text-amber-800 dark:text-amber-300">
                    The company account will be permanently deleted on{' '}
                    <strong>
                      {new Date(deletionStatus.scheduledPurgeAt).toLocaleDateString(undefined, {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                      })}
                    </strong>
                    . You can cancel this and restore the company account at any time before then.
                  </p>
                </div>
              </div>
              <div className="flex justify-end">
                <Button
                  variant="outline"
                  onClick={onCancelDeletion}
                  disabled={cancelDeletionMutation.isPending}
                  className="border-amber-400 text-amber-800 hover:bg-amber-100 dark:border-amber-600 dark:text-amber-200 dark:hover:bg-amber-900/40"
                >
                  {cancelDeletionMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Cancelling…
                    </>
                  ) : (
                    "Cancel deletion"
                  )}
                </Button>
              </div>
            </div>
          )}

          {/* Export data card */}
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200/50 dark:border-blue-700/30 rounded-xl p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-[12rem] flex-1">
                <h3 className="text-lg font-semibold text-blue-900 dark:text-blue-200 mb-1">Export company data</h3>
                <p className="text-sm text-blue-800 dark:text-blue-300">
                  Download a JSON file containing the company account, contacts, newsletters, forms, templates, and {t("navigation.reminders").toLocaleLowerCase()}. Recommended before deleting the company account.
                </p>
              </div>
              <Button
                variant="outline"
                onClick={onExportAccount}
                disabled={exportAccountMutation.isPending}
                className="flex-shrink-0"
              >
                {exportAccountMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Exporting…
                  </>
                ) : (
                  "Download export"
                )}
              </Button>
            </div>
          </div>

          {/* Delete account card — hidden while pending deletion */}
          {!isAccountPendingDeletion && (
          <div className="bg-gradient-to-r from-red-50 to-rose-50 dark:from-red-900/20 dark:to-rose-900/20 border border-red-200/50 dark:border-red-700/30 rounded-xl p-4 sm:p-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <div className="w-12 h-12 bg-gradient-to-br from-red-500 to-rose-500 rounded-full flex items-center justify-center shadow-lg flex-shrink-0">
                <Trash2 className="w-6 h-6 text-white" />
              </div>
              <div className="flex-1 space-y-4">
                <div>
                  <h3 className="text-xl font-semibold text-red-800 dark:text-red-300 mb-2">{t('profile.danger.deleteAccount')}</h3>
                  <p className="text-red-700 dark:text-red-400 leading-relaxed">
                    {t('profile.danger.deleteDescription')}
                  </p>
                  <p className="text-red-700 dark:text-red-400 leading-relaxed mt-2 text-sm">
                    {t('profile.danger.gracePeriod')}
                  </p>
                </div>
                <div className="pt-2">
                  <Button
                    variant="destructive"
                    onClick={() => setShowDeleteDialog(true)}
                    disabled={deleteAccountMutation.isPending}
                    className="flex items-center space-x-2 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 dark:from-red-500 dark:to-red-600 dark:hover:from-red-600 dark:hover:to-red-700 text-white shadow-lg px-6 h-11"
                  >
                    {deleteAccountMutation.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{t('profile.danger.deleting')}</span>
                      </>
                    ) : (
                      <>
                        <Trash2 className="w-4 h-4" />
                        <span>{t('profile.danger.deleteButton')}</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          </div>
          )}
        </CardContent>
      </Card>

      {/* Delete Account Confirmation Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={(open) => {
        setShowDeleteDialog(open);
        if (!open) {
          setDeleteConfirmText("");
          setDeletePassword("");
          setDeleteReason("");
        }
      }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center space-x-2 text-red-600">
              <AlertTriangle className="w-5 h-5" />
              <span>{t('profile.danger.deleteAccount')}</span>
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-4">
                <p>
                  {t('profile.danger.confirmDescription')}
                </p>
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Confirm your password:
                  </p>
                  <Input
                    type="password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="Your account password"
                    autoComplete="current-password"
                  />
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Type <span className="font-mono font-bold text-red-600">Delete Account</span> to confirm:
                  </p>
                  <Input
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder="Delete Account"
                    className="border-red-200 focus:border-red-400 focus:ring-red-400"
                    autoComplete="off"
                  />
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Reason (optional — helps us improve):
                  </p>
                  <Input
                    value={deleteReason}
                    onChange={(e) => setDeleteReason(e.target.value)}
                    placeholder="Why are you leaving?"
                    autoComplete="off"
                  />
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('profile.danger.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={onDeleteAccount}
              disabled={
                deleteConfirmText !== 'Delete Account' ||
                !deletePassword ||
                deleteAccountMutation.isPending
              }
              className="bg-red-600 hover:bg-red-700 focus:ring-red-600 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {t('profile.danger.confirmDelete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
