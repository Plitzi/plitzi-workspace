import type { TenantBrand } from './brand';
import type { BillingProvider } from './contract';

/** How a request named its tenant. */
export type TenantAddressing = 'domain' | 'subdomain' | 'path';

/**
 * The tenant a request resolved to, as a page, a run and a store see it — what the resolution put there and nothing a
 * request carries. `version` changes whenever the tenant does (its name, its brand), so whatever is kept under it is
 * never stale.
 */
export type ResolvedTenant = {
  id: string;
  slug: string;
  name: string;
  version: string;
  brand: TenantBrand;
  /** The plan it is on (`settings.tenants.plans`), none on a space that sells none. */
  plan?: string;
  /** What its plan includes: what a page shows (`{{ 'payments' in tenant.features }}`) and a brand field needs. */
  features: string[];
};

/**
 * Where a tenant stands — only an `active` one's pages are served; any other answers the space's 404 at every address:
 * `pending` signed itself up and waits for the space's people to review it (`signup: 'review'`), `rejected` was not
 * taken, `suspended` was stopped.
 */
export type TenantStatus = 'pending' | 'active' | 'suspended' | 'rejected';

/** Every status, as a refusal lists them. */
export const TENANT_STATUSES: readonly TenantStatus[] = ['pending', 'active', 'suspended', 'rejected'];

/**
 * Why a tenant was suspended: `unpaid` — its plan went unpaid past the space's grace, and it is served again by itself
 * once it is paid; `reports` — hidden by the reports it drew, until the space's people look at them; `manual` — the
 * space's people stopped it, and only they serve it again.
 */
export type TenantSuspensionReason = 'unpaid' | 'reports' | 'manual';

export const TENANT_SUSPENSION_REASONS: readonly TenantSuspensionReason[] = ['unpaid', 'reports', 'manual'];

/** A tenant's suspension: why, a note of the space's people's, and when (unix seconds). */
export type TenantSuspension = { reason: TenantSuspensionReason; note?: string; at: number };

/**
 * Where a tenant's subscription to a priced plan stands, as its provider last said: `canceling` is paid until `endsAt`,
 * then the tenant is on the default plan again.
 */
export type TenantBillingStatus = 'active' | 'trialing' | 'past_due' | 'canceling' | 'canceled';

/**
 * Where a tenant's subscription is paid: through the space's payment provider, or `manual` — paid to the space some other
 * way (a transfer, cash), and kept by its people with the day it is paid until (`tenant.renew`).
 */
export type TenantBillingSource = BillingProvider | 'manual';

/**
 * A tenant's subscription to a plan, kept with it: the provider's ids, and what the provider last said of it — or, paid
 * by hand, what the space's people said.
 */
export type TenantBilling = {
  provider: TenantBillingSource;
  plan: string;
  subscription: string;
  customer?: string;
  status: TenantBillingStatus;
  /** Unix seconds: when it next charges. */
  renewsAt?: number;
  /** Unix seconds: when a `canceling` one stops. */
  endsAt?: number;
  /** The seats it bought past those its plan includes (`TenantPlan.seats`); none, it bought none. */
  seats?: number;
  /** Unix seconds: when the provider first said a payment failed (`past_due`), kept while it stays so. */
  pastDueSince?: number;
};

/**
 * What a tenant's people read of its subscription — never the provider's ids — and, overdue, since when
 * (`tenantOverdueSince`): what a page says before the space stops serving it.
 */
export type TenantBillingView = Omit<TenantBilling, 'subscription' | 'customer' | 'pastDueSince'> & {
  overdueSince?: number;
};

/** A domain of a tenant's own, and the record that proves it. */
export type TenantDomainView = {
  domain: string;
  verified: boolean;
  /** What to publish on the domain's zone: the proof, and where it points. Absent once it is proven. */
  records?: { type: 'TXT' | 'CNAME' | 'A'; name: string; value: string }[];
};

/**
 * A tenant as the tasks answer it and a console shows it: its brand as its pages read it, and — for whoever manages
 * it — its personal fields and its domains.
 */
export type TenantView = {
  id: string;
  slug: string;
  name: string;
  status: TenantStatus;
  brand: TenantBrand;
  plan?: string;
  features: string[];
  /** The people its plan holds — those it includes and those the tenant bought; none, its plan counts no one. */
  seats?: number;
  /** For whoever manages it: which of its secrets are kept — never what they are. */
  secrets?: Record<string, boolean>;
  domains?: TenantDomainView[];
  /** For whoever manages it: its subscription to a priced plan, when it has one. */
  billing?: TenantBillingView;
  /** For whoever manages it, while it is suspended: why. */
  suspension?: TenantSuspension;
};
