import { BILLING_PROVIDERS, tenantPlanOf } from '../contract';
import { TENANT_SUSPENSION_REASONS } from '../types';

import type { TenantPlan, TenantPlanPrice, TenantsContract } from '../contract';
import type { TenantBilling, TenantBillingSource, TenantBillingStatus, TenantSuspension } from '../types';

/** A subscription paid to the space some other way, kept by its people (`tenant.renew`) — no provider is asked of it. */
export const MANUAL_BILLING = 'manual';

export const TENANT_BILLING_STATUSES: readonly TenantBillingStatus[] = [
  'active',
  'trialing',
  'past_due',
  'canceling',
  'canceled'
];

const SOURCES: readonly TenantBillingSource[] = [...BILLING_PROVIDERS, MANUAL_BILLING];

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A subscription as a store keeps it — or none, when what it holds is not one (a store edited by hand). */
export const tenantBillingOf = (value: unknown): TenantBilling | null => {
  if (!isObject(value)) {
    return null;
  }

  const text = (key: string): string | undefined =>
    typeof value[key] === 'string' && value[key] !== '' ? value[key] : undefined;
  const count = (key: string): number | undefined =>
    typeof value[key] === 'number' && Number.isInteger(value[key]) && value[key] >= 0 ? value[key] : undefined;
  const provider = SOURCES.find(each => each === value.provider);
  const status = TENANT_BILLING_STATUSES.find(each => each === value.status);
  const plan = text('plan');
  const subscription = text('subscription');
  if (!provider || !status || !plan || !subscription) {
    return null;
  }

  const customer = text('customer');
  const renewsAt = count('renewsAt');
  const endsAt = count('endsAt');
  const seats = count('seats');
  const pastDueSince = count('pastDueSince');

  return {
    provider,
    plan,
    subscription,
    status,
    ...(customer === undefined ? {} : { customer }),
    ...(renewsAt === undefined ? {} : { renewsAt }),
    ...(endsAt === undefined ? {} : { endsAt }),
    ...(seats ? { seats } : {}),
    ...(pastDueSince === undefined ? {} : { pastDueSince })
  };
};

/** A suspension as a store keeps it — or none, when what it holds is not one. */
export const tenantSuspensionOf = (value: unknown): TenantSuspension | null => {
  if (!isObject(value)) {
    return null;
  }

  const reason = TENANT_SUSPENSION_REASONS.find(each => each === value.reason);
  const at = typeof value.at === 'number' && Number.isInteger(value.at) && value.at >= 0 ? value.at : undefined;
  if (!reason || at === undefined) {
    return null;
  }

  return {
    reason,
    at,
    ...(typeof value.note === 'string' && value.note.trim() !== '' ? { note: value.note.trim() } : {})
  };
};

/**
 * Where a subscription stands at `now` (unix seconds): what its provider last said — and one paid by hand, past the day
 * it was paid until, is overdue (`past_due`) until the space's people renew it.
 */
export const tenantBillingStatusAt = (billing: TenantBilling, now: number): TenantBillingStatus =>
  billing.provider === MANUAL_BILLING &&
  billing.status === 'active' &&
  billing.renewsAt !== undefined &&
  billing.renewsAt <= now
    ? 'past_due'
    : billing.status;

/**
 * Since when a subscription is overdue at `now` (unix seconds) — the day one paid by hand ran out, or when the provider
 * first said a payment failed — or none while it is paid.
 */
export const tenantOverdueSince = (billing: TenantBilling, now: number): number | undefined => {
  if (tenantBillingStatusAt(billing, now) !== 'past_due') {
    return undefined;
  }

  return billing.provider === MANUAL_BILLING ? billing.renewsAt : (billing.pastDueSince ?? now);
};

/**
 * The people a tenant's plan holds: those it includes and those it bought, never past its `most` — none when its plan
 * counts no one (no `seats`, or a contract that sells no plans).
 */
export const tenantSeatsOf = (
  contract: TenantsContract,
  plan: string | null | undefined,
  billing: Pick<TenantBilling, 'plan' | 'seats'> | null | undefined
): number | undefined => {
  const held = tenantPlanOf(contract, plan);
  const seats = held ? contract.plans?.[held]?.seats : undefined;
  if (!held || !seats) {
    return undefined;
  }

  // Seats bought for another plan are that plan's: a tenant moved off it holds what its plan includes.
  const bought = billing?.plan === held ? (billing.seats ?? 0) : 0;
  const most = seats.price === undefined ? seats.included : (seats.most ?? seats.included);

  return Math.min(seats.included + bought, most);
};

/** Why a tenant may not buy `extra` seats on top of the plan — none, when it may (and 0 always may). */
export const extraSeatsProblem = (plan: TenantPlan, extra: number): string | undefined => {
  if (!Number.isInteger(extra) || extra < 0) {
    return `${JSON.stringify(extra)} is not a number of seats: 0, 1, 2…`;
  }

  if (extra === 0) {
    return undefined;
  }

  const seats = plan.seats;
  if (!seats || seats.price === undefined) {
    return `The ${plan.label} plan sells no seats past the ${seats ? String(seats.included) : 'ones it holds'}: a plan above holds more`;
  }

  const most = seats.most ?? seats.included;

  return seats.included + extra > most
    ? `The ${plan.label} plan holds ${String(most)} people at most — ${String(seats.included)} included and ${String(most - seats.included)} more to buy`
    : undefined;
};

/**
 * The plan's price with `extra` seats bought on top — what a checkout charges every interval — or why it cannot be:
 * the plan sells no more seats, or not that many.
 */
export const pricedWithSeats = (
  plan: TenantPlan & { price: TenantPlanPrice },
  extra: number
): { price: TenantPlanPrice } | { problem: string } => {
  const problem = extraSeatsProblem(plan, extra);
  if (problem) {
    return { problem };
  }

  const each = plan.seats?.price ?? 0;
  // In cents, so 3 seats at 4.10 are 12.30 — never 12.299999.
  const amount = Math.round(plan.price.amount * 100 + extra * each * 100) / 100;

  return { price: { ...plan.price, amount } };
};
