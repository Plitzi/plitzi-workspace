import { isRecord } from '@plitzi/sdk-shared/helpers';

import { ask, queryValue, recordAt, refusalOf, textAt, withParam } from './http';
import { minorUnits } from './money';
import { ownerData, ownerOfData } from './owner';

import type { BillingGateway, SeenSubscription } from './types';
import type { TenantBillingStatus } from '@plitzi/sdk-shared/tenants';

const API = 'https://api.stripe.com/v1';

/** The parameter the return address carries: Stripe writes the session's id in place of `{CHECKOUT_SESSION_ID}`. */
export const STRIPE_RETURN_PARAM = 'plan_session';

/** Nested fields as Stripe's form encoding writes them: `metadata[plitzi_plan]`. */
const formOf = (fields: Readonly<Record<string, string | undefined>>): string =>
  Object.entries(fields)
    .filter((entry): entry is [string, string] => entry[1] !== undefined)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');

/** What Stripe calls a subscription's state, in the platform's words. */
const statusOf = (subscription: Record<string, unknown>): TenantBillingStatus | 'pending' => {
  const status = subscription.status;
  if (status === 'incomplete') {
    return 'pending';
  }

  if (status === 'canceled' || status === 'unpaid' || status === 'incomplete_expired' || status === 'paused') {
    return 'canceled';
  }

  if (subscription.cancel_at_period_end === true || typeof subscription.cancel_at === 'number') {
    return 'canceling';
  }

  return status === 'trialing' ? 'trialing' : status === 'past_due' ? 'past_due' : 'active';
};

/** The end of the period paid for: on the subscription in older API versions, on its item in newer ones. */
const periodEndOf = (subscription: Record<string, unknown>): number | undefined => {
  if (typeof subscription.current_period_end === 'number') {
    return subscription.current_period_end;
  }

  const items = recordAt(subscription, 'items');
  const first = isRecord(items) && Array.isArray(items.data) ? (items.data as unknown[])[0] : undefined;

  return isRecord(first) && typeof first.current_period_end === 'number' ? first.current_period_end : undefined;
};

const seenOf = (subscription: Record<string, unknown>): SeenSubscription => {
  const status = statusOf(subscription);
  const periodEnd = periodEndOf(subscription);
  const cancelAt = typeof subscription.cancel_at === 'number' ? subscription.cancel_at : undefined;
  const owner = ownerOfData(subscription.metadata);
  const customer = textAt(subscription, 'customer');

  return {
    id: textAt(subscription, 'id') ?? '',
    status,
    ...(owner ? { owner } : {}),
    ...(customer ? { customer } : {}),
    ...(status === 'canceling' ? { endsAt: cancelAt ?? periodEnd } : periodEnd ? { renewsAt: periodEnd } : {})
  };
};

/** Stripe, signed in with the space's secret key: a Checkout Session in subscription mode, the subscription kept there. */
export const stripeGateway = (secretKey: string, fetcher: typeof fetch): BillingGateway => {
  const headers = { Authorization: `Bearer ${secretKey}`, 'Content-Type': 'application/x-www-form-urlencoded' };
  const subscription = async (id: string): Promise<SeenSubscription | undefined> => {
    const answer = await ask(fetcher, `${API}/subscriptions/${encodeURIComponent(id)}`, { method: 'GET', headers });
    if (answer.status === 404) {
      return undefined;
    }

    if (!answer.ok || !isRecord(answer.data)) {
      throw refusalOf('Stripe', `to read the subscription ${id}`, answer);
    }

    return seenOf(answer.data);
  };

  return {
    provider: 'stripe',
    checkout: async ({ owner, tenantName, planLabel, price, returnTo, cancelTo, customer }) => {
      const metadata = Object.fromEntries(
        Object.entries(ownerData(owner)).flatMap(([key, value]) => [
          [`metadata[${key}]`, value],
          [`subscription_data[metadata][${key}]`, value]
        ])
      );
      const answer = await ask(fetcher, `${API}/checkout/sessions`, {
        method: 'POST',
        headers,
        body: formOf({
          mode: 'subscription',
          // Stripe writes the session's id in place of the braces: they must reach it as they are.
          success_url: withParam(returnTo, STRIPE_RETURN_PARAM, '{CHECKOUT_SESSION_ID}'),
          cancel_url: cancelTo,
          client_reference_id: owner.tenant,
          customer,
          'line_items[0][quantity]': '1',
          'line_items[0][price_data][currency]': price.currency.toLowerCase(),
          'line_items[0][price_data][unit_amount]': String(minorUnits(price.amount, price.currency)),
          'line_items[0][price_data][recurring][interval]': price.interval,
          'line_items[0][price_data][product_data][name]': `${tenantName} — ${planLabel}`,
          ...metadata
        })
      });
      const url = textAt(answer.data, 'url');
      if (!answer.ok || !url) {
        throw refusalOf('Stripe', 'the checkout', answer);
      }

      return url;
    },
    returned: async query => {
      const session = queryValue(query, STRIPE_RETURN_PARAM);
      if (!session) {
        return undefined;
      }

      const answer = await ask(fetcher, `${API}/checkout/sessions/${encodeURIComponent(session)}`, {
        method: 'GET',
        headers
      });
      if (answer.status === 404) {
        return undefined;
      }

      if (!answer.ok || !isRecord(answer.data)) {
        throw refusalOf('Stripe', `to read the checkout ${session}`, answer);
      }

      const id = textAt(answer.data, 'subscription');
      if (answer.data.status !== 'complete' || !id) {
        return { id: id ?? '', status: 'pending' };
      }

      return subscription(id);
    },
    subscription,
    cancel: async (id, when) => {
      const answer =
        when === 'now'
          ? await ask(fetcher, `${API}/subscriptions/${encodeURIComponent(id)}`, {
              method: 'DELETE',
              headers,
              // What was paid and not used is a credit on the customer, for the plan it moves to.
              body: formOf({ prorate: 'true' })
            })
          : await ask(fetcher, `${API}/subscriptions/${encodeURIComponent(id)}`, {
              method: 'POST',
              headers,
              body: formOf({ cancel_at_period_end: 'true' })
            });
      if (answer.status === 404) {
        return undefined;
      }

      if (!answer.ok || !isRecord(answer.data)) {
        throw refusalOf('Stripe', `to cancel the subscription ${id}`, answer);
      }

      return seenOf(answer.data);
    },
    subscriptionOfEvent: event => {
      const object = recordAt(recordAt(event, 'data'), 'object');
      if (!object) {
        return undefined;
      }

      if (object.object === 'subscription') {
        return textAt(object, 'id');
      }

      // A checkout that finished, an invoice paid or not: each names the subscription it is of.
      return (
        textAt(object, 'subscription') ??
        textAt(recordAt(recordAt(object, 'parent'), 'subscription_details'), 'subscription')
      );
    }
  };
};
