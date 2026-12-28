import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface PlanChange {
  planId: string;
  expectedEnd?: string;
  billingCycle: 'monthly' | 'yearly';
}

interface DowngradeCheckResult {
  impacts: Array<{ resource: 'shops' | 'users'; current: number; limit: number | null; willSuspend: number; names: string[] }>;
  featureLosses: string[];
  emailLimitChange: { current: number | null; new: number | null };
  billing: {
    currentPlan: string;
    targetPlan: string;
    newPrice: string;
    effectiveDate: string;
  };
}

/** Shows what a downgrade locks before `onConfirm` runs. Render `dialog` once in the page. */
export function useDowngradeDialog(onConfirm: (change: PlanChange) => void) {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  // Kept while the dialog animates out, so its content does not disappear first
  const [pending, setPending] = useState<{ change: PlanChange; check: DowngradeCheckResult } | null>(null);
  const check = pending?.check;

  const requestDowngrade = async (change: PlanChange) => {
    setIsChecking(true);
    try {
      const response = await apiRequest('POST', '/api/subscription/check-downgrade', change);
      setPending({ change, check: await response.json() });
      setOpen(true);
    } catch (error: any) {
      toast({
        title: t('profile.subscription.downgradeCheckError'),
        description: error.message || t('profile.subscription.downgradeCheckErrorDescription'),
        variant: 'destructive',
      });
    } finally {
      setIsChecking(false);
    }
  };

  const dialog = (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center space-x-2 text-amber-600">
            <AlertTriangle className="w-5 h-5" />
            <span>{t('profile.subscription.downgradeConfirmTitle')}</span>
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-4 text-left">
              <p>{t('profile.subscription.downgradeConfirmDescription', {
                currentPlan: check?.billing.currentPlan,
                targetPlan: check?.billing.targetPlan,
              })}</p>

              {/* Resource impacts */}
              {!!check?.impacts.length && (
                <div className="bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-700 rounded-lg p-3 space-y-2">
                  <p className="font-medium text-amber-800 dark:text-amber-200 text-sm">
                    {t('profile.subscription.resourcesWillBeSuspended')}
                  </p>
                  {check.impacts.map(impact => (
                    <div key={impact.resource} className="text-sm text-amber-700 dark:text-amber-300">
                      • {impact.willSuspend} {impact.resource} {t('profile.subscription.willBeSuspended')}
                      <span className="text-xs ml-1">
                        ({t('profile.subscription.currentCount', { count: impact.current })} → {t('profile.subscription.newLimit', { count: impact.limit ?? 0 })})
                      </span>
                      <p className="text-xs ml-3 max-h-24 overflow-y-auto break-words">{impact.names.join(', ')}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Feature losses */}
              {!!check?.featureLosses.length && (
                <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-700 rounded-lg p-3 space-y-1">
                  <p className="font-medium text-red-800 dark:text-red-200 text-sm">
                    {t('profile.subscription.featuresLost')}
                  </p>
                  {check.featureLosses.map(feature => (
                    <p key={feature} className="text-sm text-red-700 dark:text-red-300">• {feature}</p>
                  ))}
                </div>
              )}

              {/* Email limit change */}
              {check && check.emailLimitChange.current !== check.emailLimitChange.new && (
                <p className="text-sm text-muted-foreground">
                  {t('profile.subscription.emailLimitChange', {
                    current: check.emailLimitChange.current ?? t('profile.subscription.unlimited'),
                    new: check.emailLimitChange.new ?? t('profile.subscription.unlimited'),
                  })}
                </p>
              )}

              {/* Effective date */}
              {check && (
                <div className="bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-700 rounded-lg p-3">
                  <p className="text-sm text-blue-800 dark:text-blue-200">
                    <strong>{t('profile.subscription.effectiveDateLabel')}</strong>{' '}
                    {t('profile.subscription.effectiveDateNote', {
                      date: new Date(check.billing.effectiveDate).toLocaleString(i18n.language, { dateStyle: 'long', timeStyle: 'short' }),
                      currentPlan: check.billing.currentPlan,
                      targetPlan: check.billing.targetPlan,
                    })}
                  </p>
                  {Number(check.billing.newPrice) > 0 && (
                    <p className="mt-1 text-sm font-medium">
                      {check.billing.targetPlan} · ${check.billing.newPrice} {t(pending?.change.billingCycle === 'yearly' ? 'profile.subscription.perYear' : 'profile.subscription.perMonth')}
                    </p>
                  )}
                </div>
              )}

              {/* Data preservation assurance */}
              <div className="bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-700 rounded-lg p-3">
                <p className="text-sm text-green-800 dark:text-green-200">
                  <strong>{t('profile.subscription.dataPreserved')}</strong> {t('profile.subscription.dataPreservedDescription')}
                </p>
                {check?.featureLosses.includes('Newsletters') && (
                  <p className="mt-1 text-sm">{t('profile.subscription.newsletterDrafts')}</p>
                )}
              </div>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('profile.subscription.cancelDowngrade')}</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => pending && onConfirm({ ...pending.change, expectedEnd: pending.check.billing.effectiveDate })}
            className="bg-amber-600 hover:bg-amber-700 focus:ring-amber-600"
          >
            {t('profile.subscription.confirmDowngrade')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  return { requestDowngrade, isChecking, dialog };
}
