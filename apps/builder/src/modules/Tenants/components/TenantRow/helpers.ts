import type { SpaceTenant } from '@plitzi/sdk-shared';
import type { TenantBillingView, TenantStatus } from '@plitzi/sdk-shared/tenants';
import type { StatusTone } from '@pmodules/App/components/StatusBadge';

/** Where a tenant stands, as its badge says it. */
export const STANDING: Record<TenantStatus, { label: string; tone: StatusTone }> = {
  active: { label: 'Served', tone: 'success' },
  pending: { label: 'Waiting for you', tone: 'caution' },
  suspended: { label: 'Suspended', tone: 'neutral' },
  rejected: { label: 'Turned down', tone: 'neutral' }
};

const PROVIDER_LABEL = { stripe: 'Stripe', paypal: 'PayPal', paddle: 'Paddle', manual: 'Paid manually' } as const;

const dayOf = (seconds: number): string =>
  new Date(seconds * 1000).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

const seatsOf = (billing: TenantBillingView): string =>
  billing.seats ? ` · +${String(billing.seats)} seat${billing.seats === 1 ? '' : 's'}` : '';

/** Where its subscription stands, in a few words: what it pays through, and until or from when. */
export const billingOf = (billing: TenantBillingView): { label: string; tone: StatusTone } => {
  const manual = billing.provider === 'manual';
  const through = PROVIDER_LABEL[billing.provider];
  switch (billing.status) {
    case 'canceling':
      return {
        label: `Cancelled · paid until ${billing.endsAt ? dayOf(billing.endsAt) : 'its period ends'}`,
        tone: 'info'
      };
    case 'past_due':
      return manual
        ? {
            label: `Paid manually: overdue since ${billing.renewsAt ? dayOf(billing.renewsAt) : 'its day'}`,
            tone: 'danger'
          }
        : {
            label: `${through}: last payment failed${billing.overdueSince ? ` on ${dayOf(billing.overdueSince)}` : ''}`,
            tone: 'danger'
          };
    case 'canceled':
      return { label: 'Subscription ended', tone: 'neutral' };
    default:
      return {
        label: manual
          ? `Paid manually${billing.renewsAt ? ` until ${dayOf(billing.renewsAt)}` : ''}${seatsOf(billing)}`
          : `Pays through ${through}${billing.renewsAt ? ` · renews ${dayOf(billing.renewsAt)}` : ''}${seatsOf(billing)}`,
        tone: 'success'
      };
  }
};

/** Where a tenant stands, as its badge says it — a suspended one, with why. */
export const standingOf = (tenant: Pick<SpaceTenant, 'status' | 'suspension'>): { label: string; tone: StatusTone } => {
  const standing = STANDING[tenant.status];
  const reason = tenant.status === 'suspended' ? tenant.suspension?.reason : undefined;
  if (reason === 'unpaid') {
    return { label: 'Suspended · unpaid', tone: 'caution' };
  }

  if (reason === 'reports') {
    return { label: 'Hidden · reported', tone: 'danger' };
  }

  return standing;
};

/** What changing its status says, in words of what its visitors now see. */
export const saidOf = (name: string, status: TenantStatus): string => {
  if (status === 'active') {
    return `${name} is active. Its addresses now open its pages.`;
  }

  if (status === 'rejected') {
    return `${name} was declined, and its addresses show the 404 page. Nothing is lost, and you can serve it again at any time.`;
  }

  return `${name} is suspended. Its addresses show the 404 page until you serve it again. Nothing is lost.`;
};
