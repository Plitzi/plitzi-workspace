import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { maintenanceHealth, maintenanceMiddleware, maintenanceVerdict } from './answer';
import {
  createSpaceMaintenanceStage,
  openSpaceMaintenance,
  spaceMaintenanceRefusal,
  spaceMaintenanceState
} from './space';
import {
  beginMaintenance,
  endMaintenance,
  fileMaintenance,
  isBypass,
  maintenanceEndOf,
  maintenanceFromEnv,
  maintenanceStoreFor,
  redisMaintenance
} from './state';
import { maintenanceNow, watchMaintenance } from './watch';

import type { MaintenanceAsk } from './answer';
import type { MaintenanceState, MaintenanceStore } from './state';
import type { BaseContext } from '../http/types';
import type { RedisClient } from '../redis/connection';

const folders: string[] = [];
const stops: (() => void)[] = [];

afterEach(() => {
  stops.splice(0).forEach(stop => stop());
  folders.splice(0).forEach(folder => rmSync(folder, { recursive: true, force: true }));
});

const fileStore = (): MaintenanceStore => {
  const folder = mkdtempSync(path.join(tmpdir(), 'plitzi-maintenance-'));
  folders.push(folder);

  return fileMaintenance(path.join(folder, 'tmp', 'maintenance.json'));
};

/** A request as the verdict reads it. */
const ask = (overrides: Partial<MaintenanceAsk> & { headers?: Record<string, string> } = {}): MaintenanceAsk => ({
  path: overrides.path ?? '/',
  query: overrides.query ?? {},
  header: name => overrides.headers?.[name],
  secure: overrides.secure ?? false
});

const UNDER: MaintenanceState = { on: true, since: '2026-12-05T10:00:00.000Z', message: 'Moving to a bigger database' };

describe('maintenance, kept', () => {
  it('in a file: begun with the operator’s token, said back to every reader, and ended', async () => {
    const store = fileStore();
    const { state, token } = await beginMaintenance(store, { message: 'Release 0.40', by: 'release pipeline' });

    expect(await store.read()).toEqual(state);
    expect(state).toMatchObject({ on: true, message: 'Release 0.40', by: 'release pipeline' });
    // Only its hash is kept: what is stored lets nobody through.
    expect(JSON.stringify(state)).not.toContain(token);
    expect([isBypass(state, token), isBypass(state, 'guessed'), isBypass(state, undefined)]).toEqual([
      true,
      false,
      false
    ]);

    await endMaintenance(store);
    expect(await store.read()).toEqual({ on: false });
  });

  it('in the Redis the replicas share, under its prefix — and refused, saying so, while Redis is not connected', async () => {
    const kept = new Map<string, string>();
    const client = {
      get: (key: string) => Promise.resolve(kept.get(key) ?? null),
      set: (key: string, value: string) => Promise.resolve(kept.set(key, value)),
      del: (key: string) => Promise.resolve(Number(kept.delete(key)))
    } as unknown as RedisClient; // only what the store reads and writes
    const store = redisMaintenance({ client: () => client, prefix: 'acme:' });

    await beginMaintenance(store, { until: '2026-12-05T12:00:00Z' });
    expect([...kept.keys()]).toEqual(['acme:maintenance']);
    expect(await store.read()).toMatchObject({ on: true, until: '2026-12-05T12:00:00.000Z' });
    await endMaintenance(store);
    expect(kept.size).toBe(0);

    await expect(redisMaintenance({ client: () => undefined }).read()).rejects.toThrow('which is not connected');
  });

  it('refuses an end that is no date', async () => {
    await expect(beginMaintenance(fileStore(), { until: 'tomorrow' })).rejects.toThrow('is a date and time');
  });
});

describe('what a request is answered under maintenance', () => {
  it('passes everything out of maintenance', () => {
    expect(maintenanceVerdict(ask(), { on: false })).toEqual({ pass: true });
  });

  it('is a page for a visitor and words for a page’s calls, each 503 and told when to come back', () => {
    const until = new Date(Date.now() + 10 * 60_000).toISOString();
    const page = maintenanceVerdict(ask(), { ...UNDER, until });
    const call = maintenanceVerdict(ask({ path: '/acme/_action' }), UNDER);
    const asksJson = maintenanceVerdict(ask({ path: '/api/rooms', headers: { accept: 'application/json' } }), UNDER);

    expect(page).toMatchObject({
      pass: false,
      status: 503,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'x-plitzi-maintenance': 'platform' }
    });
    expect(!page.pass && page.body).toContain('Moving to a bigger database');
    expect(!page.pass && Number(page.headers['Retry-After'])).toBeGreaterThan(590);
    expect(call).toMatchObject({ pass: false, status: 503, headers: { 'Retry-After': '300' } });
    expect(!call.pass && JSON.parse(call.body)).toEqual({
      error: 'Moving to a bigger database',
      reason: 'maintenance'
    });
    expect(asksJson).toMatchObject({ headers: { 'Content-Type': 'application/json; charset=utf-8' } });
  });

  it('passes the operator — by the link, which leaves a cookie, by the cookie, by the header — and no one else', async () => {
    const { state, token } = await beginMaintenance(fileStore());

    expect(maintenanceVerdict(ask({ query: { 'plitzi-maintenance': token }, secure: true }), state)).toEqual({
      pass: true,
      setCookie: `plitzi-maintenance=${token}; Path=/; HttpOnly; SameSite=Lax; Secure`
    });
    expect(maintenanceVerdict(ask({ headers: { cookie: `theme=dark; plitzi-maintenance=${token}` } }), state)).toEqual({
      pass: true
    });
    expect(maintenanceVerdict(ask({ headers: { 'x-plitzi-maintenance': token } }), state)).toEqual({ pass: true });
    expect(maintenanceVerdict(ask({ query: { 'plitzi-maintenance': 'guessed' } }), state)).toMatchObject({
      pass: false
    });
  });

  it('says nothing of a message as markup', () => {
    const verdict = maintenanceVerdict(ask(), { ...UNDER, message: '<script>alert(1)</script>' });

    expect(!verdict.pass && verdict.body).not.toContain('<script>alert');
  });
});

describe('maintenance, as a process reads it', () => {
  it('is read once before anything asks, again every interval, and said at /health', async () => {
    let state: MaintenanceState = { on: false };
    const store: MaintenanceStore = {
      where: 'test',
      read: () => Promise.resolve(state),
      write: () => Promise.resolve()
    };
    const watch = watchMaintenance(store, { everyMs: 20 });
    stops.push(watch.stop);
    await watch.ready;

    expect(maintenanceNow()).toEqual({ on: false });
    expect(maintenanceHealth()).toEqual({});

    state = UNDER;
    await new Promise(resolve => setTimeout(resolve, 80));

    expect(maintenanceNow()).toEqual(UNDER);
    expect(maintenanceHealth()).toEqual({ maintenance: { on: true, since: UNDER.since } });
  });

  it('keeps the last state it read while the store cannot be read', async () => {
    let failing = false;
    const store: MaintenanceStore = {
      where: 'test',
      read: () => (failing ? Promise.reject(new Error('gone')) : Promise.resolve(UNDER)),
      write: () => Promise.resolve()
    };
    const watch = watchMaintenance(store, { everyMs: 20 });
    stops.push(watch.stop);
    await watch.ready;
    failing = true;
    await new Promise(resolve => setTimeout(resolve, 60));

    expect(maintenanceNow()).toEqual(UNDER);
  });
});

describe('maintenance on an Express role', () => {
  /** A request through the middleware: whether it went on, and what was answered if not. */
  const through = (requested: string, headers: Record<string, string> = {}, except?: string[]) => {
    const answered: { status?: number; body?: string; headers: Record<string, string> } = { headers: {} };
    let went = false;
    maintenanceMiddleware(except ? { except } : {})(
      { path: requested, query: {}, headers },
      {
        setHeader: (name, value) => {
          answered.headers[name] = value;
        },
        status: code => ({
          send: body => {
            answered.status = code;
            answered.body = body;
          }
        })
      },
      () => {
        went = true;
      }
    );

    return { went, ...answered };
  };

  it('answers 503, lets the probes and what operations read through, and the operator', async () => {
    let state: MaintenanceState = { on: false };
    const store: MaintenanceStore = {
      where: 'test',
      read: () => Promise.resolve(state),
      write: () => Promise.resolve()
    };
    const { token, state: under } = await beginMaintenance(fileStore());
    state = under;
    const watch = watchMaintenance(store, { everyMs: 20 });
    stops.push(watch.stop);
    await watch.ready;

    expect(through('/workspaces')).toMatchObject({ went: false, status: 503 });
    expect(through('/health').went).toBe(true);
    expect(through('/_stats/metrics').went).toBe(true);
    expect(through('/_pools/load', {}, ['/_pools']).went).toBe(true);
    expect(through('/workspaces', { 'x-plitzi-maintenance': token }).went).toBe(true);

    // An API's callers are programs: words, whatever they accept.
    const api = { except: [] as string[] };
    let answered = '';
    maintenanceMiddleware({ ...api, json: true })(
      { path: '/workspaces', query: {}, headers: { accept: '*/*' } },
      {
        setHeader: (name, value) => {
          if (name === 'Content-Type') {
            answered = value;
          }
        },
        status: () => ({ send: () => undefined })
      },
      () => undefined
    );
    expect(answered).toBe('application/json; charset=utf-8');
  });
});

describe('a space’s maintenance, begun', () => {
  it('keeps what visitors are told and who began it — no way through, which would lead to pages that run nothing', () => {
    const maintenance = openSpaceMaintenance({ message: 'Moving the oven', by: 'ana' });

    expect(maintenance).toMatchObject({ message: 'Moving the oven', by: 'ana' });
    expect(maintenance).not.toHaveProperty('bypass');
    expect(isBypass(spaceMaintenanceState(maintenance), 'anything')).toBe(false);
    expect(() => openSpaceMaintenance({ until: 'soon' })).toThrow('is a date and time');
  });

  it('waits until the version the environment shows has its maintenance page, naming those that have none', () => {
    expect(spaceMaintenanceRefusal('production', [])).toMatch(/Nothing is served in production yet/);
    expect(
      spaceMaintenanceRefusal('production', [
        { name: 'production r12', hasMaintenancePage: true },
        { name: 'shop.example (r9)', hasMaintenancePage: false }
      ])
    ).toMatch(/^shop\.example \(r9\) has no maintenance page, so production's visitors would see none/);
    expect(spaceMaintenanceRefusal('production', [{ name: 'production r12', hasMaintenancePage: true }])).toBe(
      undefined
    );
  });
});

describe('a space’s maintenance, on a request', () => {
  /** What the stage reads of a request to a space under maintenance, and what it answered. */
  const asked = (path: string, authoring = false) => {
    const answered: { status?: number; body?: string } = {};
    const ctx = {
      req: {
        path,
        ctx: { spaceDeployment: { spaceId: 1, environment: 'main', authoring, maintenance: { since: UNDER.since } } }
      },
      res: {
        setStatus: (status: number) => (answered.status = status),
        setHeader: () => undefined,
        send: (body: string) => (answered.body = body)
      }
    };
    // Only what the stage reads of a context: the request's path and deployment, and how it answers.
    const took = createSpaceMaintenanceStage({ pages: true })(ctx as unknown as BaseContext);

    return { took, answered, held: (ctx.req.ctx as { spaceMaintenance?: unknown }).spaceMaintenance };
  };

  it('refuses every call, a server element’s data included, in words — nothing of the space runs', () => {
    for (const path of ['/_action', '/_rsc', '/fn/orders', '/acme/_rsc']) {
      const { took, answered } = asked(path);

      expect(took).toBe(true);
      expect(answered.status).toBe(503);
      expect(JSON.parse(answered.body ?? '')).toMatchObject({ reason: 'maintenance' });
    }
  });

  it('leaves a page to be drawn as the maintenance page, except an author’s preview', () => {
    expect(asked('/login')).toMatchObject({ took: false, held: { since: UNDER.since } });
    expect(asked('/login', true)).toMatchObject({ took: false, held: undefined });
  });
});

describe('maintenance set by the deployment’s environment', () => {
  it('is none where the environment says off, or nothing', () => {
    expect(maintenanceFromEnv({})).toBeUndefined();
    expect(maintenanceFromEnv({ PLITZI_MAINTENANCE: 'off' })).toBeUndefined();
    expect(maintenanceFromEnv({ PLITZI_MAINTENANCE: ' ', PLITZI_MAINTENANCE_MESSAGE: 'ignored' })).toBeUndefined();
  });

  it('is on with what it says, the operator’s token kept only hashed', () => {
    const state = maintenanceFromEnv({
      PLITZI_MAINTENANCE: 'ON',
      PLITZI_MAINTENANCE_MESSAGE: 'Moving to a bigger database',
      PLITZI_MAINTENANCE_UNTIL: '2026-12-06T18:00:00Z',
      PLITZI_MAINTENANCE_TOKEN: 'let-me-in'
    });

    expect(state).toMatchObject({
      on: true,
      message: 'Moving to a bigger database',
      until: '2026-12-06T18:00:00.000Z',
      by: 'PLITZI_MAINTENANCE'
    });
    expect(state?.bypass).not.toBe('let-me-in');
    expect(state && isBypass(state, 'let-me-in')).toBe(true);
  });

  it('refuses to start on a value it cannot read, naming what to write', () => {
    expect(() => maintenanceFromEnv({ PLITZI_MAINTENANCE: 'maybe' })).toThrow(/write on, or off/);
    expect(() => maintenanceFromEnv({ PLITZI_MAINTENANCE: 'on', PLITZI_MAINTENANCE_UNTIL: 'soon' })).toThrow(
      /a date and time .* or a while from now/
    );
  });

  it('wins over the store, which it never writes: ending it is a restart without it', async () => {
    const store = maintenanceStoreFor({ file: '/nowhere/maintenance.json', env: { PLITZI_MAINTENANCE: 'on' } });

    expect(store.where).toBe('environment variable PLITZI_MAINTENANCE');
    expect(await store.read()).toMatchObject({ on: true });
    await expect(endMaintenance(store)).rejects.toThrow(/set PLITZI_MAINTENANCE=off, or remove it, and deploy again/);
    expect(store.fixed).toMatch(/Set by the deployment's environment/);
    expect(maintenanceStoreFor({ file: '/nowhere/maintenance.json', env: {} }).where).toBe(
      'file /nowhere/maintenance.json'
    );
  });
});

describe('when a maintenance is expected to end', () => {
  const now = Date.parse('2026-12-06T10:00:00Z');

  it('is a while from now, or a date and time', () => {
    expect(maintenanceEndOf('30m', now)).toBe('2026-12-06T10:30:00.000Z');
    expect(maintenanceEndOf('2h', now)).toBe('2026-12-06T12:00:00.000Z');
    expect(maintenanceEndOf(' 1d ', now)).toBe('2026-12-07T10:00:00.000Z');
    expect(maintenanceEndOf('2026-12-06T18:00:00Z', now)).toBe('2026-12-06T18:00:00.000Z');
  });

  it('is refused otherwise, saying both forms', () => {
    expect(() => maintenanceEndOf('later', now)).toThrow(
      '(ISO, 2026-12-06T10:00:00Z) or a while from now (30m, 2h, 1d)'
    );
  });
});
