import type { TenantBillingView, TenantStatus } from '@plitzi/sdk-shared/tenants';
import type { StatusTone } from '@pmodules/App/components/StatusBadge';

/** Where a tenant stands, as its badge says it. */
export const STANDING: Record<TenantStatus, { label: string; tone: StatusTone }> = {
  active: { label: 'Served', tone: 'success' },
  pending: { label: 'Waiting for you', tone: 'caution' },
  suspended: { label: 'Suspended', tone: 'neutral' },
  rejected: { label: 'Turned down', tone: 'neutral' }
};

const PROVIDER_LABEL = { stripe: 'Stripe', paypal: 'PayPal', paddle: 'Paddle' } as const;

const dayOf = (seconds: number): string =>
  new Date(seconds * 1000).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/** Where its subscription stands, in a few words: what it pays through, and until or from when. */
export const billingOf = (billing: TenantBillingView): { label: string; tone: StatusTone } => {
  const through = PROVIDER_LABEL[billing.provider];
  switch (billing.status) {
    case 'canceling':
      return {
        label: `Canceled · paid until ${billing.endsAt ? dayOf(billing.endsAt) : 'its period ends'}`,
        tone: 'info'
      };
    case 'past_due':
      return { label: `${through}: last payment failed`, tone: 'danger' };
    case 'canceled':
      return { label: 'Subscription ended', tone: 'neutral' };
    default:
      return {
        label: `Pays through ${through}${billing.renewsAt ? ` · renews ${dayOf(billing.renewsAt)}` : ''}`,
        tone: 'success'
      };
  }
};

/** What changing its status says, in words of what its visitors now see. */
export const saidOf = (name: string, status: TenantStatus): string => {
  if (status === 'active') {
    return `${name} is served: its addresses open its pages from the next request.`;
  }

  if (status === 'rejected') {
    return `${name} was turned down: its addresses answer the 404. Nothing of it is lost; serve it again whenever you like.`;
  }

  return `${name} is suspended: its addresses answer the 404 until you serve it again. Nothing of it is lost.`;
};
