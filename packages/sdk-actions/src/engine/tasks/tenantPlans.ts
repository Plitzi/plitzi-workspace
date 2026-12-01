import { ActionRefusal } from '@plitzi/sdk-shared/functions';
import { isRecord } from '@plitzi/sdk-shared/helpers';
import { TENANT_PERMISSIONS } from '@plitzi/sdk-shared/tenants';
import {
  extraSeatsProblem,
  MANUAL_BILLING,
  pricedWithSeats,
  tenantBillingStatusAt
} from '@plitzi/sdk-shared/tenants/billing';

import { contractOf, requirePermission, storeOf, tenantOf, viewOf } from './tenant';
import { fireTenantHook } from './tenantEvents';
import { billingGatewayOf } from '../billing/gateway';

import type { BillingGateway, SeenSubscription } from '../billing/gateway';
import type { ActionTask, ActionTaskContext, ActionTenantRecord, ActionTenants } from '../types';
import type {
  TenantBilling,
  TenantBillingStatus,
  TenantPlan,
  TenantsContract,
  TenantView
} from '@plitzi/sdk-shared/tenants';

/**
 * A tenant pays for a plan of the space's itself: it subscribes through the space's own payment account
 * (`settings.tenants.billing` — Stripe, PayPal or Paddle), and is on the plan once the PROVIDER says it paid. What a
 * request carries only says which payment to look at; who the subscription is for, which plan and whether it is paid is
 * read off the provider with the space's key — written on it when the checkout was made — so a tenant never gives
 * itself a plan, nor takes another's payment as its own. `tenant.setPlan` stays the space's people's, and so does
 * `tenant.renew`: a plan paid to the space some other way — a transfer, cash — kept with the day it is paid until.
 *
 * A plan that holds people (`seats`) sells more on top: bought with the checkout, written on the subscription with its
 * owner and read back off the provider; more or fewer is a checkout again, as another plan is.
 */

/** The parameter the cancel address carries: the tenant left the checkout without paying. */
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
      `The ${plan.label} plan has no price: a tenant does not subscribe to it — the space's people put it there`
    );
  }

  return { ...plan, price: plan.price };
};

/**
 * The page a provider brings the tenant back to: an address of the site it left — never another, which would make
 * the checkout a way to send somebody anywhere — without the query a previous return left on it.
 */
const returnAddressOf = (ctx: ActionTaskContext, value: string): string => {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error('`returnTo` is not an address: give the page the tenant comes back to, `{{ navigation.href }}`');
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error(`\`returnTo\` is a ${url.protocol} address: a page of the site, https://…`);
  }

  // The same site, by its host: behind a proxy that ends TLS the server can read its own scheme as http.
  if (ctx.origin && url.host !== new URL(ctx.origin).host) {
    throw new Error(
      `\`returnTo\` is on ${url.origin}, not this site (${ctx.origin}): a tenant comes back to the page it left`
    );
  }

  url.search = '';
  url.hash = '';

  return url.toString();
};

const nowSeconds = (): number => Math.floor(Date.now() / 1000);

const PROVIDER_NAMES = { stripe: 'Stripe', paypal: 'PayPal', paddle: 'Paddle' } as const;

/**
 * A call to the provider, for a tenant's people: what went wrong is said to them in a line — the provider could not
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

/** What a subscription that stands paid says, at the provider or by hand. */
const PAID: readonly TenantBillingStatus[] = ['active', 'trialing', 'canceling'];

const SERVED_AGAIN = ' It was suspended for not paying: it is served again.';

/**
 * A tenant suspended for not paying, paid now: served again by the payment itself. One the space's people stopped, or
 * its reports hid, stays as it is — paying is not what it was stopped for.
 */
const servedIfPaid = async (
  ctx: ActionTaskContext,
  tenants: ActionTenants,
  record: ActionTenantRecord
): Promise<{ record: ActionTenantRecord; served: boolean }> => {
  const billing = record.billing;
  if (
    record.status !== 'suspended' ||
    record.suspension?.reason !== 'unpaid' ||
    !billing ||
    !PAID.includes(tenantBillingStatusAt(billing, nowSeconds()))
  ) {
    return { record, served: false };
  }

  const served = await tenants.setStatus(record.slug, 'active', null);
  if (!served) {
    return { record, served: false };
  }

  ctx.log(`The tenant "${record.slug}" was suspended for not paying, and is paid: it is served again`);
  await fireTenantHook(ctx, await contractOf(tenants), served, 'served', { after: 'unpaid' });

  return { record: served, served: true };
};

/** Why a tenant still stands suspended, in a line for the space's people. */
const stillSuspended = (record: ActionTenantRecord): string => {
  if (record.status !== 'suspended') {
    return '';
  }

  return record.suspension?.reason === 'reports'
    ? ' It stays hidden by its reports: look at them to serve it again.'
    : ' It stays suspended — it was stopped by the site’s people, not for paying: serve it again to open its pages.';
};

/**
 * What the provider said of a subscription, kept: its plan while it is paid for, the default once it is not. A
 * subscription that is not the tenant's current one changes nothing — the end of the one it left is no reason to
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
      return { record, changed: false, said: 'A subscription the tenant no longer has ended: nothing changes.' };
    }

    if (current.endsAt !== undefined && current.endsAt > nowSeconds()) {
      return { record, changed: false, said: 'Canceled: the plan holds until what was paid for runs out.' };
    }

    const ended = await tenants.setSubscription(record.id, null, null);
    ctx.log(`The tenant "${record.slug}" no longer pays for the ${current.plan} plan: it is on the default plan again`);

    return {
      record: ended ?? record,
      changed: true,
      said: 'The subscription ended: the tenant is on the default plan.'
    };
  }

  // A tenant that moved to another plan stops paying for the one it left, at once: what it paid and did not use is a
  // credit with the provider, where the provider gives one.
  let previous = '';
  if (current?.provider === MANUAL_BILLING) {
    previous = ` What it paid by hand for the ${current.plan} plan ends here.`;
  } else if (current && current.subscription !== seen.id && current.status !== 'canceled') {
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
    ...(seen.endsAt === undefined ? {} : { endsAt: seen.endsAt }),
    ...(seen.owner?.seats ? { seats: seen.owner.seats } : {}),
    // Overdue since the provider first said so — kept while it stays so, the clock a space's grace runs on.
    ...(seen.status === 'past_due'
      ? {
          pastDueSince:
            current?.subscription === seen.id && current.status === 'past_due'
              ? (current.pastDueSince ?? nowSeconds())
              : nowSeconds()
        }
      : {})
  };
  const written = await tenants.setSubscription(record.id, plan, billing);
  if (!written) {
    throw new Error('The tenant of this subscription is gone');
  }

  const { record: saved, served } = await servedIfPaid(ctx, tenants, written);
  // The provider says a payment did not go through — first said now: the space may tell the tenant at once.
  if (billing.status === 'past_due' && current?.status !== 'past_due') {
    await fireTenantHook(ctx, await contractOf(tenants), saved, 'paymentFailed', {
      plan,
      provider: billing.provider
    });
  }

  const changed =
    record.plan !== plan ||
    current?.status !== billing.status ||
    current.subscription !== seen.id ||
    (current.seats ?? 0) !== (billing.seats ?? 0);
  ctx.log(`The tenant "${record.slug}" pays for the ${plan} plan (${billing.status})`);

  return {
    record: saved,
    changed,
    said:
      (billing.status === 'canceling'
        ? 'Canceled: the plan holds until what was paid for runs out.'
        : billing.status === 'past_due'
          ? 'The last payment did not go through: the provider is trying again.'
          : 'Paid: the tenant is on the plan.') +
      previous +
      (served ? SERVED_AGAIN : '')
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

/** The seats a page asks for on top of a plan's: none written, none. */
const extraSeatsOf = (value: string): number => {
  const written = value.trim();
  if (written === '') {
    return 0;
  }

  if (!/^\d{1,4}$/u.test(written)) {
    throw new ActionRefusal(`"${written}" is not a number of seats: 0, 1, 2…`);
  }

  return Number(written);
};

const seatsSaid = (extra: number): string => (extra === 1 ? '1 seat' : `${String(extra)} seats`);

const planCheckout: ActionTask<{ plan: string; seats: string; returnTo: string }> = {
  namespace: 'tenant',
  action: 'planCheckout',
  title: 'Subscribe Tenant to a Plan',
  description:
    'Makes the checkout of a priced plan (`settings.tenants.plans.<plan>.price`) — with `seats` bought past those it includes, on a plan that sells them — for the tenant whose page asked, through the space’s payment account (`settings.tenants.billing`), and answers its `url` — the page sends the tenant there. Back on `returnTo` (a page of the same site), `tenant.planConfirm` puts it on the plan once the provider says it paid; more or fewer seats later is a checkout again. Needs `tenantManage`.',
  params: {
    plan: { type: 'text', canBind: true, defaultValue: '', label: 'Plan' },
    seats: { type: 'text', canBind: true, defaultValue: '0', label: 'Seats past those the plan includes' },
    returnTo: { type: 'text', canBind: true, defaultValue: '{{ navigation.href }}', label: 'Comes back to' }
  },
  run: async ({ plan, seats, returnTo }, ctx) => {
    const { record, contract } = await managed(ctx, 'tenant.planCheckout');
    const key = plan.trim();
    const sold = pricedPlan(contract, key);
    const extra = extraSeatsOf(seats);
    const charged = pricedWithSeats(sold, extra);
    if ('problem' in charged) {
      throw new ActionRefusal(charged.problem);
    }

    const current = record.billing;
    // Paid by hand, the same plan may be paid online instead: the checkout takes over from it.
    if (
      current &&
      current.provider !== MANUAL_BILLING &&
      current.plan === key &&
      (current.seats ?? 0) === extra &&
      current.status !== 'canceled' &&
      current.status !== 'canceling'
    ) {
      throw new ActionRefusal(
        `The tenant already pays for the ${sold.label} plan${extra > 0 ? ` with ${seatsSaid(extra)} more` : ''}`
      );
    }

    const gateway = await gatewayFor(ctx, contract);
    const back = returnAddressOf(ctx, returnTo);
    const url = await atProvider(ctx, gateway, () =>
      gateway.checkout({
        owner: { space: String(ctx.spaceId), environment: ctx.environment, tenant: record.id, plan: key, seats: extra },
        tenantName: record.name,
        planLabel: extra > 0 ? `${sold.label} + ${seatsSaid(extra)}` : sold.label,
        price: charged.price,
        returnTo: back,
        cancelTo: `${back}?${PLAN_LEFT_PARAM}=1`,
        ...(current?.customer && current.provider === gateway.provider ? { customer: current.customer } : {})
      })
    );
    ctx.log(
      `A checkout of the ${key} plan${extra > 0 ? ` with ${seatsSaid(extra)} more` : ''} was made for the tenant "${record.slug}"`
    );

    return { url, provider: gateway.provider };
  }
};

const planConfirm: ActionTask<{ query: unknown }> = {
  namespace: 'tenant',
  action: 'planConfirm',
  title: 'Confirm Tenant Plan Payment',
  description:
    'Back from a checkout of `tenant.planCheckout`: hands the provider the query its return address carried (`{{ navigation.queryParams|json_encode }}`), and — once the provider says the subscription is paid, is this tenant’s and of this space — puts the tenant on its plan; a plan it left stops being charged. Answers the `tenant`, whether it `changed` and a `message`; not paid yet changes nothing. Needs `tenantManage`.',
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
      throw new ActionRefusal('That payment is not this tenant’s subscription to a plan of this site: nothing changed');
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
      throw new ActionRefusal('The tenant pays for no plan: nothing to cancel');
    }

    if (current.status === 'canceling') {
      throw new ActionRefusal('The subscription is canceled already: the plan holds until what was paid for runs out');
    }

    if (current.provider === MANUAL_BILLING) {
      throw new ActionRefusal(
        'It is paid by hand to the site: it ends when the site’s people stop renewing it — ask them, nothing changed'
      );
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
          plan: current.plan,
          seats: current.seats ?? 0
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
    'Reads a subscription again at the provider and keeps what it says: on a tenant’s page, that tenant’s own; elsewhere — the action the provider’s notifications reach, its body as `event` — the subscription the notification names, for whichever tenant of this space it is. Only an id is read off the event: what it says is asked of the provider with the space’s key. Answers what changed, and a `message`.',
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

    if (ctx.tenant) {
      const record = await tenants.get(ctx.tenant.id);
      if (!record) {
        throw new Error('The tenant of this request is gone');
      }

      const current = record.billing;
      if (!current) {
        return {
          ...answerOf(contract, { record, changed: false, said: 'The tenant pays for no plan.' }),
          status: 'none'
        };
      }

      // Paid by hand: no provider to ask — where it stands is the day it is paid until.
      if (current.provider === MANUAL_BILLING) {
        const status = tenantBillingStatusAt(current, nowSeconds());

        return {
          ...answerOf(contract, {
            record,
            changed: false,
            said:
              status === 'past_due'
                ? 'Paid by hand, and past the day it was paid until: the site’s people renew it.'
                : 'Paid by hand to the site.'
          }),
          status
        };
      }

      const gateway = await gatewayFor(ctx, contract);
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
              owner: {
                space: String(ctx.spaceId),
                environment: ctx.environment,
                tenant: record.id,
                plan: current.plan,
                seats: current.seats ?? 0
              }
            }
      );

      return { ...answerOf(contract, applied), status: applied.record.billing?.status ?? 'none' };
    }

    const gateway = await gatewayFor(ctx, contract);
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
        message: `The tenant of the subscription ${id} is gone: nothing changed.`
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

/** A day written `YYYY-MM-DD`, as unix seconds at the end of it in UTC — what was paid covers that whole day. */
const paidThrough = (value: string): number | undefined => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(value.trim());
  if (!match) {
    return undefined;
  }

  const [, year, month, day] = match.map(Number);
  const start = Date.UTC(year, month - 1, day);
  const back = new Date(start);
  if (back.getUTCFullYear() !== year || back.getUTCMonth() !== month - 1 || back.getUTCDate() !== day) {
    return undefined;
  }

  return Math.floor(start / 1000) + DAY_SECONDS;
};

const DAY_SECONDS = 86_400;

/** The furthest a plan is paid ahead by hand: a few years, never a date mistyped into the next century. */
const MOST_YEARS_AHEAD = 5;

const renew: ActionTask<{ slug: string; plan: string; seats: string; until: string }> = {
  namespace: 'tenant',
  action: 'renew',
  title: 'Renew Tenant Plan by Hand',
  description:
    "Keeps a plan a tenant paid the space some other way — a transfer, cash — named by its `slug`: the plan, the `seats` bought past those it includes, and the day it is paid `until` (`YYYY-MM-DD`, UTC, that whole day). Past that day it reads `past_due` until it is renewed again. From the space's own pages, for a role across the space holding `tenantManage`; a tenant that pays through the provider is renewed there. Answers the `tenant` and a `message` — a suspended tenant is served again with `tenant.setStatus`.",
  params: {
    slug: { type: 'text', canBind: true, defaultValue: '', label: 'The tenant (its slug)' },
    plan: { type: 'text', canBind: true, defaultValue: '', label: 'Plan' },
    seats: { type: 'text', canBind: true, defaultValue: '0', label: 'Seats past those the plan includes' },
    until: { type: 'text', canBind: true, defaultValue: '', label: 'Paid until (YYYY-MM-DD, UTC)' }
  },
  run: async ({ slug, plan, seats, until }, ctx) => {
    if (ctx.tenant) {
      throw new Error("tenant.renew is the space's people's, on its own pages: a tenant does not renew its own plan");
    }

    const tenants = storeOf(ctx);
    requirePermission(ctx, TENANT_PERMISSIONS.manage);
    const contract = await contractOf(tenants);
    const plans = contract.plans ?? {};
    const key = plan.trim();
    if (!Object.hasOwn(plans, key) || plans[key].default) {
      const sold = Object.entries(plans)
        .filter(([, each]) => !each.default)
        .map(([name]) => name);
      throw new ActionRefusal(
        `"${key}" is not a plan a tenant pays for: the site sells ${sold.join(', ') || 'none'} — the default needs no renewal`
      );
    }

    const sold = plans[key];
    const extra = extraSeatsOf(seats);
    const seatsRefused = extraSeatsProblem(sold, extra);
    if (seatsRefused) {
      throw new ActionRefusal(seatsRefused);
    }

    const renewsAt = paidThrough(until);
    const now = nowSeconds();
    if (renewsAt === undefined) {
      throw new ActionRefusal(`"${until.trim()}" is not a day: write the day it is paid until, 2026-12-31`);
    }

    if (renewsAt <= now) {
      throw new ActionRefusal(`${until.trim()} is past: the day it is paid until is today or after`);
    }

    if (renewsAt > now + MOST_YEARS_AHEAD * 366 * DAY_SECONDS) {
      throw new ActionRefusal(`${until.trim()} is more than ${String(MOST_YEARS_AHEAD)} years ahead: check the year`);
    }

    const record = await tenants.find(slug.trim());
    if (!record) {
      throw new ActionRefusal(`The site has no tenant "${slug.trim()}": nothing changed`);
    }

    const current = record.billing;
    if (current && current.provider !== MANUAL_BILLING && current.status !== 'canceled') {
      throw new ActionRefusal(
        `${record.name} pays through ${PROVIDER_NAMES[current.provider]}: it is renewed there. Once that subscription ends, renew it here — nothing changed`
      );
    }

    const billing: TenantBilling = {
      provider: MANUAL_BILLING,
      plan: key,
      subscription: `${MANUAL_BILLING}:${record.id}`,
      status: 'active',
      renewsAt,
      ...(extra > 0 ? { seats: extra } : {})
    };
    const written = await tenants.setSubscription(record.id, key, billing);
    if (!written) {
      throw new Error(`The tenant "${record.slug}" is gone: nothing changed`);
    }

    const { record: saved, served } = await servedIfPaid(ctx, tenants, written);

    const paid = `${sold.label}${extra > 0 ? ` + ${seatsSaid(extra)}` : ''}`;
    ctx.log(`The tenant "${record.slug}" is on the ${key} plan, paid by hand until ${until.trim()}`);

    return {
      tenant: viewOf(contract, saved, true),
      message:
        `${record.name} is on ${paid}, paid until ${until.trim()}.` + (served ? SERVED_AGAIN : stillSuspended(saved))
    };
  }
};

export const tenantPlanTasks = [planCheckout, planConfirm, planCancel, planSync, renew] as ActionTask<
  Record<string, unknown>
>[];
