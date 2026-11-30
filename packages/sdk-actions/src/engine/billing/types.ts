import type { BillingProvider, TenantBillingStatus, TenantPlanPrice } from '@plitzi/sdk-shared/tenants';

/**
 * Who a subscription is for — written on it when the checkout is made, read back off the provider: never off a request,
 * so a tenant cannot name another's subscription, nor one of another space or environment, as its own.
 */
export type SubscriptionOwner = {
  space: string;
  environment: string;
  tenant: string;
  plan: string;
  /** The seats bought past those the plan includes: 0, none. */
  seats: number;
};

/** A subscription as its provider says it stands: `pending` is made but not paid yet. */
export type SeenSubscription = {
  id: string;
  status: TenantBillingStatus | 'pending';
  owner?: SubscriptionOwner;
  customer?: string;
  /** Unix seconds. */
  renewsAt?: number;
  /** Unix seconds: when a `canceling` one stops. */
  endsAt?: number;
};

/** A tenant subscribing to a plan: what it buys, and where the provider brings it back to. */
export type PlanCheckout = {
  owner: SubscriptionOwner;
  tenantName: string;
  planLabel: string;
  price: TenantPlanPrice;
  /** The page the provider returns to once it is paid; the provider adds what names the payment. */
  returnTo: string;
  /** The page it returns to when the tenant leaves without paying. */
  cancelTo: string;
  /** Its customer at the provider, when it subscribed there before: a credit for a plan it leaves goes to it. */
  customer?: string;
};

/** One payment provider, signed in with the space's own account. */
export type BillingGateway = {
  provider: BillingProvider;
  /** Makes the checkout and answers where to send the tenant to pay. */
  checkout: (asked: PlanCheckout) => Promise<string>;
  /** What the return address carried, as the page read its query: the payment it names, seen at the provider. */
  returned: (query: Readonly<Record<string, unknown>>) => Promise<SeenSubscription | undefined>;
  subscription: (id: string) => Promise<SeenSubscription | undefined>;
  /** Stops it — at once, or when what was paid for runs out. */
  cancel: (id: string, when: 'now' | 'periodEnd') => Promise<SeenSubscription | undefined>;
  /** The subscription a provider's notification is about — only its id: what it says of it is asked of the provider. */
  subscriptionOfEvent: (event: unknown) => string | undefined;
};

/** What a provider answered, read: a refusal says the provider's own words. */
export type ProviderAnswer = { ok: boolean; status: number; data: unknown };
