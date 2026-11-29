import { isRecord } from '@plitzi/sdk-shared/helpers';

import { ask, queryValue, recordAt, refusalOf, textAt, unixOf } from './http';
import { minorUnits } from './money';
import { ownerData, ownerOfData } from './owner';

import type { BillingGateway, SeenSubscription } from './types';
import type { TenantBillingStatus } from '@plitzi/sdk-shared/tenants';

/** The parameter Paddle's checkout address carries: the transaction the business pays. */
export const PADDLE_RETURN_PARAM = '_ptxn';

/** A transaction in these states was paid: the subscription it made is the business's. */
const PAID_TRANSACTION = new Set(['paid', 'completed']);

const statusOf = (subscription: Record<string, unknown>): TenantBillingStatus | 'pending' => {
  const status = subscription.status;
  if (status === 'canceled' || status === 'paused') {
    return 'canceled';
  }

  if (recordAt(subscription, 'scheduled_change')?.action === 'cancel') {
    return 'canceling';
  }

  return status === 'trialing' ? 'trialing' : status === 'past_due' ? 'past_due' : 'active';
};

const seenOf = (subscription: Record<string, unknown>): SeenSubscription => {
  const status = statusOf(subscription);
  const owner = ownerOfData(subscription.custom_data);
  const customer = textAt(subscription, 'customer_id');
  const endsAt = unixOf(recordAt(subscription, 'scheduled_change')?.effective_at);
  const renewsAt = unixOf(subscription.next_billed_at);

  return {
    id: textAt(subscription, 'id') ?? '',
    status,
    ...(owner ? { owner } : {}),
    ...(customer ? { customer } : {}),
    ...(status === 'canceling' ? (endsAt ? { endsAt } : {}) : renewsAt ? { renewsAt } : {})
  };
};

/**
 * Paddle Billing, signed in with the space's API key: a transaction for the plan at its price, whose `custom_data`
 * Paddle copies to the subscription it makes. Its checkout opens on a page of the space's that loads Paddle.js — the
 * return address, which must be on a domain Paddle approved — and that page names the transaction (`_ptxn`).
 */
export const paddleGateway = (
  credential: { apiKey: string; sandbox: boolean },
  fetcher: typeof fetch
): BillingGateway => {
  const api = credential.sandbox ? 'https://sandbox-api.paddle.com' : 'https://api.paddle.com';
  const headers = {
    Authorization: `Bearer ${credential.apiKey}`,
    'Content-Type': 'application/json',
    'Paddle-Version': '1'
  };
  const subscription = async (id: string): Promise<SeenSubscription | undefined> => {
    const answer = await ask(fetcher, `${api}/subscriptions/${encodeURIComponent(id)}`, { method: 'GET', headers });
    if (answer.status === 404) {
      return undefined;
    }

    const data = recordAt(answer.data, 'data');
    if (!answer.ok || !data) {
      throw refusalOf('Paddle', `to read the subscription ${id}`, answer);
    }

    return seenOf(data);
  };

  return {
    provider: 'paddle',
    checkout: async ({ owner, tenantName, planLabel, price, returnTo, customer }) => {
      const answer = await ask(fetcher, `${api}/transactions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          items: [
            {
              quantity: 1,
              price: {
                description: `${planLabel} plan`,
                name: planLabel,
                unit_price: { amount: String(minorUnits(price.amount, price.currency)), currency_code: price.currency },
                billing_cycle: { interval: price.interval, frequency: 1 },
                product: { name: `${tenantName} — ${planLabel}`, tax_category: 'standard' }
              }
            }
          ],
          custom_data: ownerData(owner),
          ...(customer ? { customer_id: customer } : {}),
          checkout: { url: returnTo }
        })
      });
      const url = textAt(recordAt(recordAt(answer.data, 'data'), 'checkout'), 'url');
      if (!answer.ok || !url) {
        throw refusalOf('Paddle', 'the checkout', answer);
      }

      return url;
    },
    returned: async query => {
      const transaction = queryValue(query, PADDLE_RETURN_PARAM);
      if (!transaction) {
        return undefined;
      }

      const answer = await ask(fetcher, `${api}/transactions/${encodeURIComponent(transaction)}`, {
        method: 'GET',
        headers
      });
      if (answer.status === 404) {
        return undefined;
      }

      const data = recordAt(answer.data, 'data');
      if (!answer.ok || !data) {
        throw refusalOf('Paddle', `to read the transaction ${transaction}`, answer);
      }

      const id = textAt(data, 'subscription_id');
      if (!id || typeof data.status !== 'string' || !PAID_TRANSACTION.has(data.status)) {
        return { id: id ?? '', status: 'pending' };
      }

      return subscription(id);
    },
    subscription,
    cancel: async (id, when) => {
      const answer = await ask(fetcher, `${api}/subscriptions/${encodeURIComponent(id)}/cancel`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ effective_from: when === 'now' ? 'immediately' : 'next_billing_period' })
      });
      if (answer.status === 404) {
        return undefined;
      }

      const data = recordAt(answer.data, 'data');
      if (!answer.ok || !data) {
        throw refusalOf('Paddle', `to cancel the subscription ${id}`, answer);
      }

      return seenOf(data);
    },
    subscriptionOfEvent: event => {
      const data = recordAt(event, 'data');
      const type = isRecord(event) && typeof event.event_type === 'string' ? event.event_type : '';

      return type.startsWith('subscription.') ? textAt(data, 'id') : textAt(data, 'subscription_id');
    }
  };
};
