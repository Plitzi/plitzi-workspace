import { describe, expect, it, vi } from 'vitest';

import { connectorPresets } from '@plitzi/sdk-shared/connectors';

import { DEFAULT_LIMITS } from './limits';
import { createRedactor } from './scope';
import { createRunFetch, taskContextFor } from './taskContext';
import { actionLookupsOf } from '../configSeam';

import type { TaskContextDeps } from './taskContext';
import type { ActionTenantRecord, ActionTenantStore } from '../types';
import type { OfflineDataRaw } from '@plitzi/sdk-shared';
import type { TenantsContract } from '@plitzi/sdk-shared/tenants';

/** A backend answering `bytes` bytes, in chunks of 64 KB, with no `Content-Length`: counted as it streams. */
const answering =
  (bytes: number): typeof fetch =>
  () => {
    let left = bytes;
    const body = new ReadableStream<Uint8Array>({
      pull: controller => {
        if (left <= 0) {
          controller.close();

          return;
        }

        const size = Math.min(65_536, left);
        left -= size;
        controller.enqueue(new Uint8Array(size));
      }
    });

    return Promise.resolve(new Response(body, { status: 200 }));
  };

describe('what one run’s answers may carry back together', () => {
  const limits = { ...DEFAULT_LIMITS, maxResponseBytes: 3_000_000, maxRunBytes: 5_000_000 };

  it('reads answers until their total passes the run’s budget, then refuses, naming it', async () => {
    const told = vi.fn();
    const runFetch = createRunFetch(answering(2_000_000), new AbortController().signal, limits, ['run'], told);

    await expect((await runFetch('https://a.example/')).arrayBuffer()).resolves.toHaveProperty('byteLength', 2_000_000);
    await expect((await runFetch('https://b.example/')).arrayBuffer()).resolves.toHaveProperty('byteLength', 2_000_000);
    await expect((await runFetch('https://c.example/')).arrayBuffer()).rejects.toThrow(
      'more than its 5000000 byte budget across its requests'
    );
    // Once, so a task that catches the failure and goes on still leaves the ceiling named in the run's trace.
    await expect((await runFetch('https://d.example/')).arrayBuffer()).rejects.toMatchObject({
      reason: 'over_capacity'
    });
    expect(told).toHaveBeenCalledTimes(1);
    expect(told.mock.calls[0]?.[0]).toContain('limits: { maxRunBytes }');
  });

  it('is a budget of the run, not of the process: another run starts from nothing', async () => {
    const first = createRunFetch(answering(2_500_000), new AbortController().signal, limits, ['run-1']);
    const second = createRunFetch(answering(2_500_000), new AbortController().signal, limits, ['run-2']);

    // The first run spends its whole budget, exactly…
    await expect((await first('https://a.example/')).arrayBuffer()).resolves.toBeDefined();
    await expect((await first('https://b.example/')).arrayBuffer()).resolves.toBeDefined();
    // …and the second has all of its own.
    await expect((await second('https://a.example/')).arrayBuffer()).resolves.toBeDefined();
    await expect((await second('https://b.example/')).arrayBuffer()).resolves.toBeDefined();
  });
});

describe('the tenant as a step’s credential', () => {
  const contract: TenantsContract = {
    brand: { name: { type: 'text', label: 'Name' } },
    plans: {
      free: { label: 'Free', features: [], default: true },
      standard: { label: 'Standard', features: ['payments'] }
    },
    secrets: { stripeKey: { label: 'Stripe secret key', feature: 'payments' }, note: { label: 'Note' } }
  };
  const store = (plan: string | null): ActionTenantStore =>
    ({
      get: () =>
        Promise.resolve({
          id: 't1',
          slug: 'acme',
          name: 'Acme',
          status: 'active',
          brand: {},
          plan,
          secrets: [],
          domains: [],
          embedSites: [],
          billing: null
        }),
      secrets: {
        setSecrets: () => Promise.reject(new Error('not written here')),
        secrets: () => Promise.resolve({ stripeKey: 'sk_test_acme', note: 'plain', gone: 'undeclared' })
      }
    }) as unknown as ActionTenantStore; // The reads the tenant's credential makes; nothing else is called.
  const contextOf = (tenants: ActionTenantStore, tenant?: { id: string; slug: string }) => {
    const redactor = createRedactor();
    const make = taskContextFor(
      {
        lookups: {
          getAction: () => Promise.resolve(undefined),
          getCredential: () => Promise.resolve({ token: 'space' }),
          getTenantsContract: () => Promise.resolve(contract)
        },
        adapters: { tenants: { store: tenants } }
      },
      { redactor, later: { queue: () => undefined, lookups: {}, maxAttempts: 1 } } as unknown as TaskContextDeps, // A credential registers with the redactor alone; the queue is bound, never used.
      {
        runId: 'r',
        spaceId: 3,
        environment: 'production',
        trigger: 'call',
        callerId: 'c',
        ...(tenant ? { tenant } : {})
      },
      new AbortController().signal,
      fetch
    );

    return { ctx: make({}), redactor };
  };

  it('reaches the secrets of the request’s tenant its plan includes, and redacts them', async () => {
    const { ctx, redactor } = contextOf(store('standard'), { id: 't1', slug: 'acme' });

    expect(await ctx.credential('tenant')).toEqual({ stripeKey: 'sk_test_acme', note: 'plain' });
    expect(redactor.redact('key sk_test_acme')).not.toContain('sk_test_acme');
  });

  // Saved while on Standard, held back on Free: a tenant that moved down does not keep charging with its key.
  it('holds back a secret its plan does not include, and reaches nothing outside a tenant’s request', async () => {
    expect(await contextOf(store(null), { id: 't1', slug: 'acme' }).ctx.credential('tenant')).toEqual({
      note: 'plain'
    });
    expect(await contextOf(store('standard')).ctx.credential('tenant')).toBeUndefined();
    expect(await contextOf(store('standard'), { id: 't1', slug: 'acme' }).ctx.credential('cms')).toEqual({
      token: 'space'
    });
  });
});

describe('the tenants’ contract a run reads', () => {
  const contractRead = (
    latest: number | undefined,
    declared: unknown = { brand: {}, roles: { owner: ['tenantManage'] } },
    {
      store = {} as ActionTenantStore,
      accountChanged
    }: { store?: ActionTenantStore; accountChanged?: (accountId: number) => Promise<void> } = {}
  ) => {
    const asked: { environment: string; revision?: number }[] = [];
    const lookups = actionLookupsOf({
      latestRevision: () => Promise.resolve(latest),
      action: () => Promise.resolve(undefined),
      // What the space declares, read off its document — no store says it.
      document: (_spaceId, { environment }, revision) => {
        asked.push({ environment, revision });

        return Promise.resolve({
          schema: {
            settings: { tenants: declared },
            pages: ['join', 'admin-salons'],
            pageFolders: [{ id: 'back-office', name: 'Back office', slug: 'admin' }],
            flat: {
              join: { id: 'join', attributes: { slug: 'join' } },
              'admin-salons': { id: 'admin-salons', attributes: { slug: '', folder: 'back-office' } }
            }
          }
        } as unknown as OfflineDataRaw); // The parts of a document the contract and the routes read.
      }
    });
    const make = taskContextFor(
      { lookups, adapters: { tenants: { store }, ...(accountChanged ? { users: { accountChanged } } : {}) } },
      {
        redactor: createRedactor(),
        later: { queue: () => undefined, lookups: {}, maxAttempts: 1 }
      } as unknown as TaskContextDeps, // The contract is read through the tenants alone; the queue is bound, never used.
      {
        runId: 'r',
        spaceId: 3,
        environment: 'production',
        at: { environment: 'production', revision: 0 },
        trigger: 'call',
        callerId: 'c'
      },
      new AbortController().signal,
      fetch
    );

    return { tenants: make({}).tenants, asked };
  };

  it('is the space’s, read off its document at the revision every read of the space is', async () => {
    const { tenants, asked } = contractRead(5);

    expect(await tenants?.contract()).toMatchObject({ roles: { owner: ['tenantManage'] } });
    expect(asked).toEqual([{ environment: 'production', revision: 5 }]);
  });

  // The space declares tenants, and wrongly: what to fix is said, never read as a space that serves none.
  it('says what is wrong with a declaration that is not one', async () => {
    const { tenants } = contractRead(5, { brand: 'colours' });

    await expect(tenants?.contract()).rejects.toThrow('settings.tenants');
  });

  it('is not read where the environment has nothing published', async () => {
    const { tenants, asked } = contractRead(undefined);

    expect(await tenants?.contract()).toBeUndefined();
    expect(asked).toEqual([]);
  });

  // A store that keeps what a backend keeps, and no more: the task that needs a group it has not got says so.
  it('refuses the task of a group the store keeps none of, naming it, and reads none of its secrets', async () => {
    const { tenants } = contractRead(5);

    await expect(tenants?.setBrand('t1', { name: 'Lola' }, [])).rejects.toThrow(
      'its tenant store has no `brand` (adapters.tenants.store.brand)'
    );
    await expect(tenants?.setPlan('lola', 'pro')).rejects.toThrow('`plans`');
    expect(await tenants?.secrets('t1')).toEqual({});
    expect(await tenants?.people('t1')).toBeUndefined();
  });

  /**
   * Who creates a tenant is its owner from then on — in the store. A deployment whose accounts say who holds what
   * (`accounts.loadAccess`) answers a session with what they held when it began: told, it answers the owner now, not at
   * their next sign-in.
   */
  /**
   * A tenant reached by its path is named by the address's first segment, before any page: Turnero's back office
   * (`/admin`) was a 404 for everybody once a salon signed up as `admin` — the platform's store checked, a backend's
   * and a file's could not.
   */
  it('takes no address the space or the server answers itself, whichever store keeps the tenants', async () => {
    const asked: string[] = [];
    const store = {
      create: (_scope: unknown, tenant: { slug: string }) => {
        asked.push(tenant.slug);

        return Promise.resolve({ id: 't1', slug: tenant.slug } as unknown as ActionTenantRecord); // Not read here.
      }
    } as unknown as ActionTenantStore; // Only `create` is reached.
    const { tenants } = contractRead(5, undefined, { store });
    const owner = { accountId: 7, role: 'owner' };

    for (const slug of ['admin', 'join', 'admin-salons', 'auth', 'fn']) {
      expect(await tenants?.create({ slug, name: 'Mine', status: 'pending' }, owner)).toBe('taken');
    }

    await tenants?.create({ slug: 'clara', name: 'Clara', status: 'pending' }, owner);
    expect(asked).toEqual(['clara']);
  });

  it('tells the deployment of the account it made a tenant’s owner, and of nobody when the address was taken', async () => {
    const told: number[] = [];
    const accountChanged = (accountId: number) => {
      told.push(accountId);

      return Promise.resolve();
    };
    const created = { id: 't9', slug: 'ana' } as unknown as ActionTenantRecord; // What create answered; nothing of it is read here.
    const answers: (ActionTenantRecord | 'taken')[] = [created, 'taken', created];
    // Only `create` is reached.
    const store = { create: () => Promise.resolve(answers.shift()) } as unknown as ActionTenantStore;
    const { tenants } = contractRead(5, undefined, { store, accountChanged });

    expect(
      await tenants?.create({ slug: 'ana', name: 'Ana', status: 'pending' }, { accountId: 7, role: 'owner' })
    ).toBe(created);
    expect(
      await tenants?.create({ slug: 'lola', name: 'Lola', status: 'pending' }, { accountId: 8, role: 'owner' })
    ).toBe('taken');
    await tenants?.create({ slug: 'north', name: 'North', status: 'pending' }, { accountId: '9', role: 'owner' });

    expect(told).toEqual([7, 9]);
  });
});

/**
 * A connector a run reaches (`ctx.connector`) is given its own credential as a connector reads one — only an author's
 * (`custom`), whatever else a run may read: a manifest names an endpoint its author chose, and a payment account's key
 * must not go there because a step asked for the connector rather than the credential.
 */
describe('a connector a run reaches', () => {
  const contextWith = (kind: string) => {
    const preset = connectorPresets.find(item => item.id === 'strapi');
    if (!preset) {
      throw new Error('No strapi preset');
    }

    const lookups = actionLookupsOf({
      action: () => Promise.resolve(undefined),
      connector: () => Promise.resolve({ ...structuredClone(preset.manifest), credential: 'cms' }),
      credential: () => Promise.resolve({ kind, values: { token: 't-1' } })
    });

    const make = taskContextFor(
      { lookups },
      {
        redactor: createRedactor(),
        later: { queue: () => undefined, lookups: {}, maxAttempts: 1 }
      } as unknown as TaskContextDeps, // A credential registers with the redactor alone; the queue is bound, never used.
      { runId: 'r', spaceId: 3, environment: 'production', trigger: 'call', callerId: 'c' },
      new AbortController().signal,
      fetch
    );

    return make({});
  };

  it('is given its own credential when it is of a kind a connector reads', async () => {
    expect((await contextWith('custom').connector('cms'))?.credential).toEqual({ token: 't-1' });
  });

  it('is refused one of another kind, even inside a run that may read it as itself', async () => {
    const ctx = contextWith('stripe');

    await expect(ctx.connector('cms')).rejects.toThrow('a connector reads only custom ones');
    expect(await ctx.credential('cms')).toEqual({ token: 't-1' });
  });
});
