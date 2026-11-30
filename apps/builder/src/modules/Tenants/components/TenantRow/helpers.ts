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

const PROVIDER_LABEL = { stripe: 'Stripe', paypal: 'PayPal', paddle: 'Paddle', manual: 'Paid by hand' } as const;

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
        label: `Canceled · paid until ${billing.endsAt ? dayOf(billing.endsAt) : 'its period ends'}`,
        tone: 'info'
      };
    case 'past_due':
      return manual
        ? {
            label: `Paid by hand: overdue since ${billing.renewsAt ? dayOf(billing.renewsAt) : 'its day'}`,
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
          ? `Paid by hand${billing.renewsAt ? ` until ${dayOf(billing.renewsAt)}` : ''}${seatsOf(billing)}`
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
    return `${name} is served: its addresses open its pages from the next request.`;
  }

  if (status === 'rejected') {
    return `${name} was turned down: its addresses answer the 404. Nothing of it is lost; serve it again whenever you like.`;
  }

  return `${name} is suspended: its addresses answer the 404 until you serve it again. Nothing of it is lost.`;
};
