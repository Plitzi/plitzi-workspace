import { fakeProvider } from '../../billing/tests/fakeProvider';
import { tenantPlanTasks } from '../tenantPlans';

import type { AskedRequest, RouteAnswer } from '../../billing/tests/fakeProvider';
import type { ActionTaskContext, ActionTenantRecord, ActionTenants } from '../../types';
import type { TenantBilling, TenantsContract, TenantStatus, TenantSuspension } from '@plitzi/sdk-shared/tenants';

/** The plan tasks' tests' own: a contract that sells plans, a Stripe faked at `fetch`, a tenant and its store. */

export const CONTRACT: TenantsContract = {
  brand: { name: { type: 'text', label: 'Name', default: 'Untitled' } },
  plans: {
    free: { label: 'Free', features: [], default: true },
    standard: {
      label: 'Standard',
      features: ['payments'],
      price: { amount: 12, currency: 'EUR', interval: 'month' },
      seats: { included: 5, price: 4.1, most: 20 }
    },
    pro: { label: 'Pro', features: ['payments', 'team'], price: { amount: 24, currency: 'EUR', interval: 'month' } }
  },
  billing: { provider: 'stripe', credential: 'billing' },
  roles: { owner: ['tenantManage'], staff: [] }
};

export const OWNER = {
  plitzi_space: '3',
  plitzi_environment: 'production',
  plitzi_tenant: '1',
  plitzi_plan: 'standard'
};
export const IN_A_MONTH = Math.floor(Date.now() / 1000) + 30 * 86400;
export const A_DAY_AGO = Math.floor(Date.now() / 1000) - 86400;

export const subscription = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  id: 'sub_new',
  object: 'subscription',
  status: 'active',
  customer: 'cus_acme',
  cancel_at_period_end: false,
  metadata: OWNER,
  items: { data: [{ current_period_end: IN_A_MONTH }] },
  ...overrides
});

export const record = (billing: TenantBilling | null = null, plan: string | null = null): ActionTenantRecord => ({
  id: '1',
  slug: 'acme',
  name: 'Acme',
  status: 'active',
  brand: {},
  plan,
  secrets: [],
  domains: [],
  embedSites: [],
  billing,
  suspension: null
});

export const setup = (
  routes: Record<string, (request: AskedRequest) => RouteAnswer>,
  options: {
    held?: ActionTenantRecord;
    permissions?: string[];
    tenant?: boolean;
    credential?: boolean;
    contract?: TenantsContract;
  } = {}
) => {
  let held = options.held ?? record();
  const written: { plan: string | null; billing: TenantBilling | null }[] = [];
  const store = {
    contract: () => Promise.resolve(options.contract ?? CONTRACT),
    get: (tenantId: string) => Promise.resolve(tenantId === '1' ? held : undefined),
    find: (slug: string) => Promise.resolve(slug === 'acme' ? held : undefined),
    setStatus: (slug: string, status: TenantStatus, suspension: TenantSuspension | null) => {
      if (slug !== 'acme') {
        return Promise.resolve(undefined);
      }

      held = { ...held, status, suspension };

      return Promise.resolve(held);
    },
    setSubscription: (_tenantId: string, plan: string | null, billing: TenantBilling | null) => {
      written.push({ plan, billing });
      held = { ...held, plan, billing };

      return Promise.resolve(held);
    }
  } as unknown as ActionTenants; // The plan tasks read the contract and the tenant, and write its subscription: nothing else.
  const { fetcher, asked } = fakeProvider(routes);
  const logs: string[] = [];
  const hooks: Record<string, unknown>[] = [];
  const ctx = {
    laterIn: (_tenant: unknown, request: { input?: Record<string, unknown> }) => {
      hooks.push(request.input ?? {});

      return Promise.resolve({ id: 'later', at: 0 });
    },
    trigger: 'call',
    spaceId: 3,
    environment: 'production',
    origin: 'https://shop.example',
    tenants: store,
    ...(options.tenant === false ? {} : { tenant: { id: '1', slug: 'acme' } }),
    user: {
      id: 7,
      username: 'owner',
      email: 'owner@example.com',
      verified: true,
      permissions: options.permissions ?? ['tenantManage'],
      roles: []
    },
    credential: (name: string) =>
      Promise.resolve(options.credential === false || name !== 'billing' ? undefined : { secretKey: 'sk_test_space' }),
    fetch: fetcher,
    log: (line: string) => logs.push(line)
  } as unknown as ActionTaskContext; // What the plan tasks read of a run's context; the rest is not built here.

  return { ctx, asked, written, logs, hooks, held: () => held };
};

export const task = (action: string) => {
  const found = tenantPlanTasks.find(entry => entry.action === action);
  if (!found) {
    throw new Error(`No tenant.${action}`);
  }

  return found;
};

/** A task run as a step runs it: each param it is not given at its default. */
export const run = (action: string, params: Record<string, unknown>, ctx: ActionTaskContext) => {
  const found = task(action);
  const defaults = Object.fromEntries(
    Object.entries(found.params).map(([key, param]) => [key, 'defaultValue' in param ? param.defaultValue : undefined])
  );

  return found.run({ ...defaults, ...params }, ctx);
};
