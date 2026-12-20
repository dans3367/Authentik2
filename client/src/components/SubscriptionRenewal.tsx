import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import type { UserSubscriptionResponse } from '@shared/schema';

type CurrentPlan = NonNullable<UserSubscriptionResponse['subscription']>;

export function SubscriptionRenewal({ subscription }: { subscription: CurrentPlan }) {
  const client = useQueryClient();
  const { toast } = useToast();
  const canceled = subscription.cancelAtPeriodEnd;
  const mutation = useMutation({
    mutationFn: () => apiRequest('POST', canceled ? '/api/subscription/reactivate' : '/api/subscription/cancel', {}),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['/api/subscription/my-subscription'] });
      toast({ title: canceled ? 'Automatic renewal restored' : 'Automatic renewal canceled' });
    },
    onError: () => toast({ title: 'Could not update renewal. Please try again.', variant: 'destructive' }),
  });
  const portal = useMutation({
    mutationFn: async () => (await apiRequest('POST', '/api/subscription/create-portal-session', {})).json(),
    onSuccess: ({ url }) => window.location.assign(url),
    onError: () => toast({ title: 'Could not open the Stripe billing portal.', variant: 'destructive' }),
  });
  if (!subscription.canManageRenewal) return null;
  const date = new Date(subscription.trialEnd && subscription.status === 'trialing'
    ? subscription.trialEnd : subscription.currentPeriodEnd).toLocaleString();
  const amount = subscription.isYearly ? subscription.plan.yearlyPrice : subscription.plan.price;
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
      <span>{canceled ? `Access ends ${date}. You won’t be charged again.` :
        `Renews at $${amount} per ${subscription.isYearly ? 'year' : 'month'} on ${date}.`}</span>
      <Button variant="outline" size="sm" disabled={portal.isPending} onClick={() => portal.mutate()}>
        Payment method &amp; invoices
      </Button>
      <Button variant="outline" size="sm" disabled={mutation.isPending}
        onClick={() => {
          if (window.confirm(canceled ? `Resume billing at $${amount} on ${date}?` :
            `Cancel automatic renewal? You’ll keep access until ${date}.`)) mutation.mutate();
        }}>
        {mutation.isPending ? 'Updating…' : canceled ? 'Resume billing' : 'Cancel renewal'}
      </Button>
    </div>
  );
}
