import { tenantTasks } from '../tenant';

import type { ActionTaskContext, ActionTenantRecord, ActionTenants } from '../../types';
import type { RunUser } from '@plitzi/sdk-shared';
import type { TenantsContract } from '@plitzi/sdk-shared/tenants';

/** The tenant tasks' tests' own: a contract, a tenant, a store that records what it is asked, a run's context. */

export const CONTRACT: TenantsContract = {
  brand: {
    name: { type: 'text', label: 'Name', default: 'Untitled', head: 'title' },
    primary: { type: 'color', label: 'Main colour', default: '#7c3aed', token: 'primary', scale: true },
    phone: { type: 'phone', label: 'Phone', pii: true }
  },
  roles: { owner: ['tenantManage', 'tenantBrand'], staff: ['ordersManage'] },
  signup: true
};

export const record = (overrides: Partial<ActionTenantRecord> = {}): ActionTenantRecord => ({
  id: '1',
  slug: 'acme',
  name: 'Acme',
  status: 'active',
  brand: { primary: '#0f766e', phone: '+34 600 000 000' },
  plan: null,
  secrets: [],
  domains: [{ domain: 'acme.example', verified: true }],
  embedSites: [],
  billing: null,
  suspension: null,
  ...overrides
});

export type Calls = {
  plans: unknown[];
  sealed: unknown[];
  created: unknown[];
  branded: unknown[];
  invited: unknown[];
  domains: unknown[];
  embedded: unknown[];
  statuses: unknown[];
  listed: unknown[];
};

export const fakeStore = (
  contract: TenantsContract | null = CONTRACT,
  answers: { taken?: boolean; domainTaken?: boolean; held?: ActionTenantRecord } = {}
) => {
  const calls: Calls = {
    plans: [],
    sealed: [],
    created: [],
    branded: [],
    invited: [],
    domains: [],
    embedded: [],
    statuses: [],
    listed: []
  };
  let held = answers.held ?? record();
  const store: ActionTenants = {
    contract: () => Promise.resolve(contract ?? undefined),
    create: (tenant, owner) => {
      calls.created.push({ tenant, owner });

      return Promise.resolve(answers.taken ? 'taken' : record({ slug: tenant.slug, name: tenant.name }));
    },
    get: tenantId => Promise.resolve(tenantId === '1' ? held : undefined),
    find: slug => Promise.resolve(slug === held.slug ? held : undefined),
    list: page => {
      calls.listed.push(page);

      return Promise.resolve({ tenants: [record()], ...(page.after ? {} : { next: 'acme' }) });
    },
    setStatus: (slug, status, suspension) => {
      calls.statuses.push({ slug, status, ...(suspension ? { suspension } : {}) });

      return Promise.resolve(slug === 'acme' ? record({ status, suspension }) : undefined);
    },
    setPlan: (slug, plan) => {
      calls.plans.push({ slug, plan });
      held = { ...held, plan };

      return Promise.resolve(slug === 'acme' ? held : undefined);
    },
    setSecrets: (tenantId, change) => {
      calls.sealed.push({ tenantId, change });
      const kept = new Set(held.secrets);
      for (const [key, value] of Object.entries(change)) {
        if (value === null) {
          kept.delete(key);
        } else {
          kept.add(key);
        }
      }

      held = { ...held, secrets: [...kept] };

      return Promise.resolve(held);
    },
    secrets: () => Promise.resolve({ stripeKey: 'sk_test_tenant', paypalSecret: 'pp_secret' }),
    setSubscription: (_tenantId, plan, billing) => {
      held = { ...held, plan, billing };

      return Promise.resolve(held);
    },
    setBrand: (tenantId, change, personal) => {
      calls.branded.push({ tenantId, change, personal });

      return Promise.resolve(record({ brand: { ...record().brand, ...change } }));
    },
    invite: (tenantId, email, role) => {
      calls.invited.push({ tenantId, email, role });

      return Promise.resolve();
    },
    people: () =>
      Promise.resolve([
        { email: 'owner@acme.example', role: 'owner' },
        { email: 'staff@acme.example', role: 'staff' }
      ]),
    setEmbedSites: (tenantId, sites) => {
      calls.embedded.push({ tenantId, sites });
      held = { ...held, embedSites: sites };

      return Promise.resolve(tenantId === held.id ? held : undefined);
    },
    addDomain: (tenantId, domain) => {
      calls.domains.push({ tenantId, domain });

      return Promise.resolve(
        answers.domainTaken
          ? 'taken'
          : { domain, verified: false, records: [{ type: 'TXT', name: `_plitzi.${domain}`, value: 'proof' }] }
      );
    }
  };

  return { store, calls };
};

export const user = (permissions: string[] = []): RunUser => ({
  id: 42,
  username: 'ada',
  email: 'ada@example.com',
  verified: true,
  permissions,
  roles: []
});

export const context = (
  overrides: Partial<ActionTaskContext> = {}
): { ctx: ActionTaskContext; logs: string[]; calls: Calls } => {
  const { store, calls } = fakeStore();
  const logs: string[] = [];
  const ctx = {
    trigger: 'call',
    tenants: store,
    log: (line: string) => logs.push(line),
    ...overrides
  } as unknown as ActionTaskContext; // A task reads only these fields; the rest of a run's context is not built here.

  return { ctx, logs, calls };
};

/** A task run as a step runs it: each param it is not given at its default. */
export const task = (action: string) => {
  const found = tenantTasks.find(entry => entry.action === action);
  if (!found) {
    throw new Error(`No tenant.${action}`);
  }

  const defaults = Object.fromEntries(
    Object.entries(found.params).map(([key, param]) => [key, 'defaultValue' in param ? param.defaultValue : undefined])
  );

  return {
    ...found,
    run: (params: Record<string, unknown>, ctx: ActionTaskContext) => found.run({ ...defaults, ...params }, ctx)
  };
};

export const ON_ACME = { tenant: { id: '1', slug: 'acme' } };

export const SOLD: TenantsContract = {
  ...CONTRACT,
  brand: { ...CONTRACT.brand, payLink: { type: 'url', label: 'Payment link', feature: 'payments' } },
  plans: {
    free: { label: 'Free', features: [], default: true },
    standard: { label: 'Standard', features: ['payments'] }
  },
  secrets: {
    stripeKey: { label: 'Stripe secret key', feature: 'payments' },
    paypalSecret: { label: 'PayPal secret', feature: 'payments' }
  }
};
