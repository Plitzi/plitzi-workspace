import { ActionRefusal } from '@plitzi/sdk-shared/functions';
import { isRecord } from '@plitzi/sdk-shared/helpers';
import { TENANT_PERMISSIONS } from '@plitzi/sdk-shared/tenants';

import { contractOf, requirePermission, storeOf, tenantOf, viewOf } from './tenant';
import { billingGatewayOf } from '../billing';

import type { BillingGateway, SeenSubscription } from '../billing';
import type { ActionTask, ActionTaskContext, ActionTenantRecord, ActionTenants } from '../types';
import type { TenantBilling, TenantPlan, TenantsContract, TenantView } from '@plitzi/sdk-shared/tenants';

/**
 * A business pays for a plan of the space's itself: it subscribes through the space's own payment account
 * (`settings.tenants.billing` — Stripe, PayPal or Paddle), and is on the plan once the PROVIDER says it paid. What a
 * request carries only says which payment to look at; who the subscription is for, which plan and whether it is paid is
 * read off the provider with the space's key — written on it when the checkout was made — so a business never gives
 * itself a plan, nor takes another's payment as its own. `tenant.setPlan` stays the space's people's.
 */

/** The parameter the cancel address carries: the business left the checkout without paying. */
export const PLAN_LEFT_PARAM = 'plan_left';

/** What the page hands a task, read: JSON written as text, or the value as it came. */
const parsed = (value: unknown, what: string): unknown => {
  if (typeof value !== 'string') {
    return value;
  }

  if (value.trim() === '') {
    return {};
  }

  try {
    return JSON.parse(value) as unknown;
  } catch {
    throw new Error(`${what} is not valid JSON`);
  }
};

/** The space's payment provider, signed in with the credential its contract names. */
const gatewayFor = async (ctx: ActionTaskContext, contract: TenantsContract): Promise<BillingGateway> => {
  const billing = contract.billing;
  if (!billing) {
    throw new Error(
      'This space bills no plans: declare `settings.tenants.billing` and give the plans it sells a `price`'
    );
  }

  const credential = await ctx.credential(billing.credential);
  if (!credential) {
    throw new Error(
      `The space has no credential "${billing.credential}", the payment account \`settings.tenants.billing\` names: add it in Settings → Credentials`
    );
  }

  return billingGatewayOf(billing.provider, credential, billing.credential, ctx.fetch);
};

/** A plan the space sells for a price, by key — or why it is not one. */
const pricedPlan = (
  contract: TenantsContract,
  key: string
): TenantPlan & { price: NonNullable<TenantPlan['price']> } => {
  const plans = contract.plans ?? {};
  const name = key.trim();
  if (!Object.hasOwn(plans, name)) {
    throw new ActionRefusal(
      `"${name}" is not a plan of the space's: it sells ${Object.keys(plans).join(', ') || 'none'}`
    );
  }

  const plan = plans[name];
  if (!plan.price) {
    throw new ActionRefusal(
      `The ${plan.label} plan has no price: a business does not subscribe to it — the space's people put it there`
    );
  }

  return { ...plan, price: plan.price };
};

/**
 * The page a provider brings the business back to: an address of the site it left — never another, which would make
 * the checkout a way to send somebody anywhere — without the query a previous return left on it.
 */
const returnAddressOf = (ctx: ActionTaskContext, value: string): string => {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error('`returnTo` is not an address: give the page the business comes back to, `{{ navigation.href }}`');
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error(`\`returnTo\` is a ${url.protocol} address: a page of the site, https://…`);
  }

  // The same site, by its host: behind a proxy that ends TLS the server can read its own scheme as http.
  if (ctx.origin && url.host !== new URL(ctx.origin).host) {
    throw new Error(
      `\`returnTo\` is on ${url.origin}, not this site (${ctx.origin}): a business comes back to the page it left`
    );
  }

  url.search = '';
  url.hash = '';

  return url.toString();
};

const nowSeconds = (): number => Math.floor(Date.now() / 1000);

const PROVIDER_NAMES = { stripe: 'Stripe', paypal: 'PayPal', paddle: 'Paddle' } as const;

/**
 * A call to the provider, for a business's people: what went wrong is said to them in a line — the provider could not
 * take it, nothing changed — and in full in the run's log, where the space's people read the provider's own words.
 */
const atProvider = async <T>(ctx: ActionTaskContext, gateway: BillingGateway, work: () => Promise<T>): Promise<T> => {
  try {
    return await work();
  } catch (error) {
    if (error instanceof ActionRefusal) {
      throw error;
    }

    ctx.log(error instanceof Error ? error.message : String(error));
    throw new ActionRefusal(
      `${PROVIDER_NAMES[gateway.provider]} could not take it just now, so nothing changed. Try again in a moment.`
    );
  }
};

/** Whether a subscription seen at the provider is for this space, in this environment — and for a plan it sells. */
const ownedHere = (ctx: ActionTaskContext, contract: TenantsContract, seen: SeenSubscription): boolean =>
  seen.owner !== undefined &&
  seen.owner.space === String(ctx.spaceId) &&
  seen.owner.environment === ctx.environment &&
  Object.hasOwn(contract.plans ?? {}, seen.owner.plan);

type Applied = { record: ActionTenantRecord; changed: boolean; said: string };

/**
 * What the provider said of a subscription, kept: its plan while it is paid for, the default once it is not. A
 * subscription that is not the business's current one changes nothing — the end of the one it left is no reason to
 * drop the one it moved to — and one canceled before its end keeps its plan until then.
 */
const apply = async (
  ctx: ActionTaskContext,
  tenants: ActionTenants,
  gateway: BillingGateway,
  record: ActionTenantRecord,
  seen: SeenSubscription
): Promise<Applied> => {
  const current = record.billing;
  const plan = seen.owner?.plan;
  if (seen.status === 'pending' || !plan) {
    return { record, changed: false, said: 'Not paid yet: the plan changes once the provider says it is.' };
  }

  if (seen.status === 'canceled') {
    if (!current || current.subscription !== seen.id) {
      return { record, changed: false, said: 'A subscription the business no longer has ended: nothing changes.' };
    }

    if (current.endsAt !== undefined && current.endsAt > nowSeconds()) {
      return { record, changed: false, said: 'Canceled: the plan holds until what was paid for runs out.' };
    }

    const ended = await tenants.setSubscription(record.id, null, null);
    ctx.log(`The tenant "${record.slug}" no longer pays for the ${current.plan} plan: it is on the default plan again`);

    return {
      record: ended ?? record,
      changed: true,
      said: 'The subscription ended: the business is on the default plan.'
    };
  }

  // A business that moved to another plan stops paying for the one it left, at once: what it paid and did not use is a
  // credit with the provider, where the provider gives one.
  let previous = '';
  if (current && current.subscription !== seen.id && current.status !== 'canceled') {
    try {
      await gateway.cancel(current.subscription, 'now');
      previous = ` Its ${current.plan} subscription was stopped.`;
    } catch (error) {
      previous = ` Its ${current.plan} subscription could NOT be stopped — cancel it at the provider: ${error instanceof Error ? error.message : String(error)}`;
      ctx.log(`The tenant "${record.slug}" kept paying for ${current.plan}:${previous}`);
    }
  }

  const billing: TenantBilling = {
    provider: gateway.provider,
    plan,
    subscription: seen.id,
    status: seen.status,
    ...(seen.customer ? { customer: seen.customer } : current?.customer ? { customer: current.customer } : {}),
    ...(seen.renewsAt === undefined ? {} : { renewsAt: seen.renewsAt }),
    ...(seen.endsAt === undefined ? {} : { endsAt: seen.endsAt })
  };
  const saved = await tenants.setSubscription(record.id, plan, billing);
  if (!saved) {
    throw new Error('The business of this subscription is gone');
  }

  const changed = record.plan !== plan || current?.status !== billing.status || current.subscription !== seen.id;
  ctx.log(`The tenant "${record.slug}" pays for the ${plan} plan (${billing.status})`);

  return {
    record: saved,
    changed,
    said:
      (billing.status === 'canceling'
        ? 'Canceled: the plan holds until what was paid for runs out.'
        : billing.status === 'past_due'
          ? 'The last payment did not go through: the provider is trying again.'
          : 'Paid: the business is on the plan.') + previous
  };
};

const answerOf = (
  contract: TenantsContract,
  applied: Applied
): { tenant: TenantView; changed: boolean; message: string } => ({
  tenant: viewOf(contract, applied.record, true),
  changed: applied.changed,
  message: applied.said
});

/** The tenant of the request, its record and the space's contract — for whoever manages it. */
const managed = async (
  ctx: ActionTaskContext,
  task: string
): Promise<{ tenants: ActionTenants; record: ActionTenantRecord; contract: TenantsContract }> => {
  const tenants = storeOf(ctx);
  const { id } = tenantOf(ctx, task);
  requirePermission(ctx, TENANT_PERMISSIONS.manage);
  const [contract, record] = await Promise.all([contractOf(tenants), tenants.get(id)]);
  if (!record) {
    throw new Error('The tenant of this request is gone');
  }

  return { tenants, record, contract };
};

const planCheckout: ActionTask<{ plan: string; returnTo: string }> = {
  namespace: 'tenant',
  action: 'planCheckout',
  title: 'Subscribe Tenant to a Plan',
  description:
    'Makes the checkout of a priced plan (`settings.tenants.plans.<plan>.price`) for the tenant whose page asked, through the space’s payment account (`settings.tenants.billing`), and answers its `url` — the page sends the business there. Back on `returnTo` (a page of the same site), `tenant.planConfirm` puts it on the plan once the provider says it paid. Needs `tenantManage`.',
  params: {
    plan: { type: 'text', canBind: true, defaultValue: '', label: 'Plan' },
    returnTo: { type: 'text', canBind: true, defaultValue: '{{ navigation.href }}', label: 'Comes back to' }
  },
  run: async ({ plan, returnTo }, ctx) => {
    const { record, contract } = await managed(ctx, 'tenant.planCheckout');
    const key = plan.trim();
    const sold = pricedPlan(contract, key);
    const current = record.billing;
    if (current && current.plan === key && current.status !== 'canceled' && current.status !== 'canceling') {
      throw new ActionRefusal(`The business already pays for the ${sold.label} plan`);
    }

    const gateway = await gatewayFor(ctx, contract);
    const back = returnAddressOf(ctx, returnTo);
    const url = await atProvider(ctx, gateway, () =>
      gateway.checkout({
        owner: { space: String(ctx.spaceId), environment: ctx.environment, tenant: record.id, plan: key },
        tenantName: record.name,
        planLabel: sold.label,
        price: sold.price,
        returnTo: back,
        cancelTo: `${back}?${PLAN_LEFT_PARAM}=1`,
        ...(current?.customer && current.provider === gateway.provider ? { customer: current.customer } : {})
      })
    );
    ctx.log(`A checkout of the ${key} plan was made for the tenant "${record.slug}"`);

    return { url, provider: gateway.provider };
  }
};

const planConfirm: ActionTask<{ query: unknown }> = {
  namespace: 'tenant',
  action: 'planConfirm',
  title: 'Confirm Tenant Plan Payment',
  description:
    'Back from a checkout of `tenant.planCheckout`: hands the provider the query its return address carried (`{{ navigation.queryParams|json_encode }}`), and — once the provider says the subscription is paid, is this business’s and of this space — puts the business on its plan; a plan it left stops being charged. Answers the `tenant`, whether it `changed` and a `message`; not paid yet changes nothing. Needs `tenantManage`.',
  params: {
    query: {
      type: 'codemirror-json',
      canBind: true,
      defaultValue: '{{ navigation.queryParams|json_encode }}',
      label: 'The return address’s query'
    }
  },
  run: async ({ query }, ctx) => {
    const { tenants, record, contract } = await managed(ctx, 'tenant.planConfirm');
    const read = parsed(query, 'The return address’s query');
    if (!isRecord(read)) {
      throw new Error('The return address’s query is not one: hand it `{{ navigation.queryParams|json_encode }}`');
    }

    const gateway = await gatewayFor(ctx, contract);
    const seen = await atProvider(ctx, gateway, () => gateway.returned(read));
    if (!seen) {
      throw new ActionRefusal(`The address names no payment ${gateway.provider} knows of: nothing changed`);
    }

    if (seen.status !== 'pending' && (!ownedHere(ctx, contract, seen) || seen.owner?.tenant !== record.id)) {
      throw new ActionRefusal(
        'That payment is not this business’s subscription to a plan of this site: nothing changed'
      );
    }

    return answerOf(contract, await apply(ctx, tenants, gateway, record, seen));
  }
};

const planCancel: ActionTask<Record<string, never>> = {
  namespace: 'tenant',
  action: 'planCancel',
  title: 'Cancel Tenant Plan',
  description:
    'Stops the subscription of the tenant whose page asked when what it paid for runs out: it keeps its plan until then, and is on the default plan after. Answers the `tenant` and a `message`. Needs `tenantManage`.',
  params: {},
  run: async (_params, ctx) => {
    const { tenants, record, contract } = await managed(ctx, 'tenant.planCancel');
    const current = record.billing;
    if (!current || current.status === 'canceled') {
      throw new ActionRefusal('The business pays for no plan: nothing to cancel');
    }

    if (current.status === 'canceling') {
      throw new ActionRefusal('The subscription is canceled already: the plan holds until what was paid for runs out');
    }

    const gateway = await gatewayFor(ctx, contract);
    const seen = await atProvider(ctx, gateway, () => gateway.cancel(current.subscription, 'periodEnd'));
    if (!seen) {
      throw new Error(
        `${gateway.provider} has no subscription ${current.subscription}: it may have been removed there`
      );
    }

    return answerOf(
      contract,
      await apply(ctx, tenants, gateway, record, {
        ...seen,
        owner: seen.owner ?? {
          space: String(ctx.spaceId),
          environment: ctx.environment,
          tenant: record.id,
          plan: current.plan
        }
      })
    );
  }
};

const planSync: ActionTask<{ event: unknown }> = {
  namespace: 'tenant',
  action: 'planSync',
  title: 'Sync Tenant Plan',
  description:
    'Reads a subscription again at the provider and keeps what it says: on a tenant’s page, that tenant’s own; elsewhere — the action the provider’s notifications reach, its body as `event` — the subscription the notification names, for whichever business of this space it is. Only an id is read off the event: what it says is asked of the provider with the space’s key. Answers what changed, and a `message`.',
  params: {
    event: {
      type: 'codemirror-json',
      canBind: true,
      defaultValue: '{{ input|json_encode }}',
      label: 'The provider’s notification'
    }
  },
  run: async ({ event }, ctx) => {
    const tenants = storeOf(ctx);
    const contract = await contractOf(tenants);
    const gateway = await gatewayFor(ctx, contract);

    if (ctx.tenant) {
      const record = await tenants.get(ctx.tenant.id);
      if (!record) {
        throw new Error('The tenant of this request is gone');
      }

      const current = record.billing;
      if (!current) {
        return {
          ...answerOf(contract, { record, changed: false, said: 'The business pays for no plan.' }),
          status: 'none'
        };
      }

      const seen = await atProvider(ctx, gateway, () => gateway.subscription(current.subscription));
      const applied = await apply(
        ctx,
        tenants,
        gateway,
        record,
        seen && ownedHere(ctx, contract, seen) && seen.owner?.tenant === record.id
          ? seen
          : // Gone at the provider: as good as ended.
            {
              id: current.subscription,
              status: 'canceled',
              owner: { space: String(ctx.spaceId), environment: ctx.environment, tenant: record.id, plan: current.plan }
            }
      );

      return { ...answerOf(contract, applied), status: applied.record.billing?.status ?? 'none' };
    }

    const id = gateway.subscriptionOfEvent(parsed(event, 'The notification'));
    if (!id) {
      return { changed: false, status: 'none', message: 'The notification is about no subscription: nothing to read.' };
    }

    const seen = await gateway.subscription(id);
    if (!seen || !ownedHere(ctx, contract, seen) || !seen.owner) {
      return {
        changed: false,
        status: 'none',
        message: `The subscription ${id} is not one of this site’s plans: nothing changed.`
      };
    }

    const record = await tenants.get(seen.owner.tenant);
    if (!record) {
      return {
        changed: false,
        status: 'none',
        message: `The business of the subscription ${id} is gone: nothing changed.`
      };
    }

    const applied = await apply(ctx, tenants, gateway, record, seen);

    return {
      changed: applied.changed,
      status: applied.record.billing?.status ?? 'none',
      tenant: applied.record.slug,
      message: applied.said
    };
  }
};

export const tenantPlanTasks = [planCheckout, planConfirm, planCancel, planSync] as ActionTask<
  Record<string, unknown>
>[];
