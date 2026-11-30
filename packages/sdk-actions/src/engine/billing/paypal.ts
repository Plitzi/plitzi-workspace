import { isRecord } from '@plitzi/sdk-shared/helpers';

import { ask, queryValue, recordAt, refusalOf, textAt, unixOf } from './http';
import { decimalAmount } from './money';
import { seatsOfData } from './owner';

import type { BillingGateway, PlanCheckout, SeenSubscription, SubscriptionOwner } from './types';
import type { TenantBillingStatus } from '@plitzi/sdk-shared/tenants';

/** The parameter PayPal adds to the return address: the subscription the tenant approved. */
export const PAYPAL_RETURN_PARAM = 'subscription_id';

/** How many pages of the space's plans are read looking for one at a price: 20 each. */
const PLAN_PAGES = 10;

/**
 * The keys of the owner in PayPal's one free field, `custom_id`: 127 characters, which a tenant's id (36), a plan's key
 * (up to 40) and the other metadata's long keys would not fit in — so a letter each.
 */
const CUSTOM_KEYS = {
  space: 's',
  environment: 'e',
  tenant: 't',
  plan: 'p',
  seats: 'n'
} as const satisfies Record<keyof SubscriptionOwner, string>;

const customIdOf = (owner: SubscriptionOwner): string =>
  (Object.keys(CUSTOM_KEYS) as (keyof SubscriptionOwner)[])
    .map(key => `${CUSTOM_KEYS[key]}=${String(owner[key])}`)
    .join(';');

const ownerOfCustomId = (customId: string | undefined): SubscriptionOwner | undefined => {
  if (!customId) {
    return undefined;
  }

  const parts = Object.fromEntries(customId.split(';').map(part => part.split('=', 2) as [string, string | undefined]));
  const space = parts[CUSTOM_KEYS.space];
  const environment = parts[CUSTOM_KEYS.environment];
  const tenant = parts[CUSTOM_KEYS.tenant];
  const plan = parts[CUSTOM_KEYS.plan];

  return space && environment && tenant && plan
    ? { space, environment, tenant, plan, seats: seatsOfData(parts[CUSTOM_KEYS.seats]) }
    : undefined;
};

const statusOf = (status: unknown): TenantBillingStatus | 'pending' => {
  switch (status) {
    case 'ACTIVE':
      return 'active';
    case 'SUSPENDED':
      return 'past_due';
    case 'CANCELLED':
    case 'EXPIRED':
      return 'canceled';
    default:
      // APPROVAL_PENDING, APPROVED: approved and not charged yet — PayPal activates it a moment later.
      return 'pending';
  }
};

const seenOf = (subscription: Record<string, unknown>): SeenSubscription => {
  const owner = ownerOfCustomId(textAt(subscription, 'custom_id'));
  const renewsAt = unixOf(recordAt(subscription, 'billing_info')?.next_billing_time);
  const customer = textAt(recordAt(subscription, 'subscriber'), 'payer_id');

  return {
    id: textAt(subscription, 'id') ?? '',
    status: statusOf(subscription.status),
    ...(owner ? { owner } : {}),
    ...(customer ? { customer } : {}),
    ...(renewsAt ? { renewsAt } : {})
  };
};

/** The name a plan is kept under at PayPal: its price in it, so a price changed is another plan, never the old one. */
const planNameOf = ({ owner, planLabel, price }: PlanCheckout): string =>
  `${planLabel} · ${decimalAmount(price.amount, price.currency)} ${price.currency}/${price.interval} [${owner.plan}]`;

/**
 * PayPal, signed in with the space's app: a subscription needs a plan, and a plan a product — both made the first time
 * a plan is sold at a price, and found again after (the product by the id it was given, the plan by its name).
 */
export const paypalGateway = (
  credential: { clientId: string; secret: string; sandbox: boolean },
  fetcher: typeof fetch
): BillingGateway => {
  const api = credential.sandbox ? 'https://api-m.sandbox.paypal.com' : 'https://api-m.paypal.com';
  let token: Promise<string> | undefined;
  const signIn = async (): Promise<string> => {
    const answer = await ask(fetcher, `${api}/v1/oauth2/token`, {
      method: 'POST',
      headers: {
        // A client ID and secret are ASCII: `btoa` encodes them as Node and a browser both do.
        Authorization: `Basic ${btoa(`${credential.clientId}:${credential.secret}`)}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: 'grant_type=client_credentials'
    });
    const accessToken = textAt(answer.data, 'access_token');
    if (!answer.ok || !accessToken) {
      throw refusalOf('PayPal', 'the space’s client ID and secret', answer);
    }

    return accessToken;
  };
  const headers = async (): Promise<Record<string, string>> => {
    token ??= signIn();

    return {
      Authorization: `Bearer ${await token}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation'
    };
  };

  const productOf = async (owner: SubscriptionOwner): Promise<string> => {
    const id = `plitzi-space-${owner.space}`;
    const found = await ask(fetcher, `${api}/v1/catalogs/products/${id}`, { method: 'GET', headers: await headers() });
    if (found.ok) {
      return id;
    }

    const made = await ask(fetcher, `${api}/v1/catalogs/products`, {
      method: 'POST',
      headers: await headers(),
      body: JSON.stringify({ id, name: 'Plans', type: 'SERVICE' })
    });
    if (!made.ok) {
      throw refusalOf('PayPal', 'to keep the plans’ product', made);
    }

    return id;
  };

  const planOf = async (asked: PlanCheckout): Promise<string> => {
    const product = await productOf(asked.owner);
    const name = planNameOf(asked);
    for (let page = 1; page <= PLAN_PAGES; page += 1) {
      const listed = await ask(
        fetcher,
        `${api}/v1/billing/plans?product_id=${product}&page_size=20&page=${String(page)}`,
        { method: 'GET', headers: await headers() }
      );
      if (!listed.ok) {
        throw refusalOf('PayPal', 'to list the plans', listed);
      }

      const plans = isRecord(listed.data) && Array.isArray(listed.data.plans) ? (listed.data.plans as unknown[]) : [];
      const match = plans.find(plan => isRecord(plan) && plan.name === name && plan.status === 'ACTIVE');
      const id = textAt(match, 'id');
      if (id) {
        return id;
      }

      if (plans.length < 20) {
        break;
      }
    }

    const made = await ask(fetcher, `${api}/v1/billing/plans`, {
      method: 'POST',
      headers: await headers(),
      body: JSON.stringify({
        product_id: product,
        name,
        status: 'ACTIVE',
        billing_cycles: [
          {
            frequency: { interval_unit: asked.price.interval === 'year' ? 'YEAR' : 'MONTH', interval_count: 1 },
            tenure_type: 'REGULAR',
            sequence: 1,
            total_cycles: 0,
            pricing_scheme: {
              fixed_price: {
                value: decimalAmount(asked.price.amount, asked.price.currency),
                currency_code: asked.price.currency
              }
            }
          }
        ],
        payment_preferences: { auto_bill_outstanding: true, payment_failure_threshold: 3 }
      })
    });
    const id = textAt(made.data, 'id');
    if (!made.ok || !id) {
      throw refusalOf('PayPal', `to make the plan ${name}`, made);
    }

    return id;
  };

  const subscription = async (id: string): Promise<SeenSubscription | undefined> => {
    const answer = await ask(fetcher, `${api}/v1/billing/subscriptions/${encodeURIComponent(id)}`, {
      method: 'GET',
      headers: await headers()
    });
    if (answer.status === 404) {
      return undefined;
    }

    if (!answer.ok || !isRecord(answer.data)) {
      throw refusalOf('PayPal', `to read the subscription ${id}`, answer);
    }

    return seenOf(answer.data);
  };

  return {
    provider: 'paypal',
    checkout: async asked => {
      const plan = await planOf(asked);
      const answer = await ask(fetcher, `${api}/v1/billing/subscriptions`, {
        method: 'POST',
        headers: await headers(),
        body: JSON.stringify({
          plan_id: plan,
          custom_id: customIdOf(asked.owner),
          application_context: {
            brand_name: asked.tenantName.slice(0, 127),
            user_action: 'SUBSCRIBE_NOW',
            shipping_preference: 'NO_SHIPPING',
            return_url: asked.returnTo,
            cancel_url: asked.cancelTo
          }
        })
      });
      const links = isRecord(answer.data) && Array.isArray(answer.data.links) ? (answer.data.links as unknown[]) : [];
      const approve = textAt(
        links.find(link => isRecord(link) && link.rel === 'approve'),
        'href'
      );
      if (!answer.ok || !approve) {
        throw refusalOf('PayPal', 'the subscription', answer);
      }

      return approve;
    },
    returned: async query => {
      const id = queryValue(query, PAYPAL_RETURN_PARAM);

      return id ? subscription(id) : undefined;
    },
    subscription,
    cancel: async (id, when) => {
      // PayPal stops a subscription at once and charges no more: what was paid runs to its next billing time, which is
      // read before it goes.
      const before = await subscription(id);
      if (!before) {
        return undefined;
      }

      const answer = await ask(fetcher, `${api}/v1/billing/subscriptions/${encodeURIComponent(id)}/cancel`, {
        method: 'POST',
        headers: await headers(),
        body: JSON.stringify({ reason: 'Cancelled by the tenant' })
      });
      if (!answer.ok) {
        throw refusalOf('PayPal', `to cancel the subscription ${id}`, answer);
      }

      const { renewsAt, ...kept } = before;

      return when === 'periodEnd' && renewsAt
        ? { ...kept, status: 'canceling', endsAt: renewsAt }
        : { ...kept, status: 'canceled' };
    },
    subscriptionOfEvent: event => {
      const resource = recordAt(event, 'resource');
      if (!resource) {
        return undefined;
      }

      // A subscription's own events name it; a payment of one names it as its billing agreement.
      return isRecord(event) && event.resource_type === 'subscription'
        ? textAt(resource, 'id')
        : textAt(resource, 'billing_agreement_id');
    }
  };
};
