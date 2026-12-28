import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import type { UserSubscriptionResponse } from '@shared/schema';

type CurrentPlan = NonNullable<UserSubscriptionResponse['subscription']>;

export function SubscriptionRenewal({ subscription }: { subscription: CurrentPlan }) {
  const client = useQueryClient();
  const { toast } = useToast();
  const { t, i18n } = useTranslation();
  const pending = subscription.scheduledChange;
  const canceled = subscription.cancelAtPeriodEnd && !pending;
  const mutation = useMutation({
    mutationFn: (action: 'cancel-plan-change' | 'reactivate' | 'cancel') =>
      apiRequest('POST', '/api/subscription/' + action, {}),
    onSuccess: async (_, action) => {
      await client.invalidateQueries({ queryKey: ['/api/subscription/my-subscription'] });
      const title = action === 'cancel-plan-change' ? t('profile.subscription.changeUndone')
        : action === 'reactivate' ? 'Automatic renewal restored' : 'Automatic renewal canceled';
      toast({ title });
    },
    onError: () => toast({ title: 'Could not update renewal. Please try again.', variant: 'destructive' }),
  });
  const portal = useMutation({
    mutationFn: async () => (await apiRequest('POST', '/api/subscription/create-portal-session', {})).json(),
    onSuccess: ({ url }) => window.location.assign(url),
    onError: () => toast({ title: 'Could not open the Stripe billing portal.', variant: 'destructive' }),
  });
  if (!subscription.canManageRenewal && !pending) return null;
  const date = new Date(subscription.trialEnd && subscription.status === 'trialing'
    ? subscription.trialEnd : subscription.currentPeriodEnd).toLocaleString();
  const amount = subscription.isYearly ? subscription.plan.yearlyPrice : subscription.plan.price;
  function updateRenewal() {
    const prompt = canceled ? `Resume billing at $${amount} on ${date}?`
      : `Cancel automatic renewal${pending ? ' and the scheduled plan change' : ''}? You’ll keep access until ${date}.`;
    if (window.confirm(prompt)) mutation.mutate(canceled ? 'reactivate' : 'cancel');
  }

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
      <span>{pending ? t('profile.subscription.pendingChange', {
        currentPlan: subscription.plan.displayName,
        targetPlan: subscription.canManageRenewal && Number(pending.price) > 0
          ? `${pending.displayName} ($${pending.price} ${t(pending.isYearly ? 'profile.subscription.perYear' : 'profile.subscription.perMonth')})`
          : pending.displayName,
        date: new Date(pending.effectiveDate).toLocaleString(i18n.language, { dateStyle: 'long', timeStyle: 'short' }),
      }) : canceled ? `Access ends ${date}. You won’t be charged again.` :
        `Renews at $${amount} per ${subscription.isYearly ? 'year' : 'month'} on ${date}.`}</span>
      {pending && (
        <Button variant="outline" size="sm" disabled={mutation.isPending}
          onClick={() => {
            if (!subscription.canManageRenewal || window.confirm(`Keep ${subscription.plan.displayName} and renew at $${amount} on ${date}?`)) {
              mutation.mutate('cancel-plan-change');
            }
          }}>
          {t('profile.subscription.undoChange')}
        </Button>
      )}
      {subscription.canManageRenewal && (
        <Button variant="outline" size="sm" disabled={portal.isPending} onClick={() => portal.mutate()}>
          Payment method &amp; invoices
        </Button>
      )}
      {subscription.canManageRenewal && !(pending && subscription.cancelAtPeriodEnd) && (
        <Button variant="outline" size="sm" disabled={mutation.isPending} onClick={updateRenewal}>
          {mutation.isPending ? 'Updating…' : canceled ? 'Resume billing' : 'Cancel renewal'}
        </Button>
      )}
    </div>
  );
}
