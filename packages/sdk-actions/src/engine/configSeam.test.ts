import { describe, expect, it, vi } from 'vitest';

import { connectorPresets } from '@plitzi/sdk-shared/connectors';

import { actionLookupsOf, connectorLookupsOf, dbDriversOf, functionsConfigOf } from './configSeam';

const manifest = () => {
  const found = connectorPresets.find(item => item.id === 'strapi');
  if (!found) {
    throw new Error('No strapi preset');
  }

  return structuredClone(found.manifest);
};

const document = {
  name: 'Send quote',
  enabled: true,
  output: { total: { type: 'number' } },
  nodes: {
    start: {
      id: 'start',
      type: 'trigger',
      action: 'call',
      params: { access: 'session', input: '{"amount":{"type":"number","required":true}}' },
      afterNode: 'ret'
    },
    ret: { id: 'ret', type: 'task', action: 'flow.output', params: { values: '{}' } }
  }
};

describe('connectorLookupsOf', () => {
  it('hands a manifest back under the id it was asked by, and nothing for one the store does not have', async () => {
    const stored = manifest();
    const lookups = connectorLookupsOf({ connector: (_, id) => Promise.resolve(id === 'cms' ? stored : undefined) });

    expect(await lookups?.getConnector(1, 'cms')).toEqual({ ...stored, id: 'cms' });
    expect(await lookups?.getConnector(1, 'other')).toBeUndefined();
  });

  it('refuses what is not a manifest, saying what is wrong with it', async () => {
    const lookups = connectorLookupsOf({
      connector: () => Promise.resolve({ ...manifest(), baseUrl: 'cms.example.com' })
    });

    await expect(lookups?.getConnector(7, 'cms')).rejects.toThrow(
      /Connector "cms" of space 7 is not a manifest this server can run — baseUrl: /
    );
  });

  it('is one seam per adapter, checking a cached manifest once', async () => {
    const stored = manifest();
    const space = { connector: vi.fn(() => Promise.resolve(stored)) };

    expect(connectorLookupsOf(space)).toBe(connectorLookupsOf(space));
    await connectorLookupsOf(space)?.getConnector(1, 'cms');
    await connectorLookupsOf(space)?.getConnector(1, 'cms');

    expect(space.connector).toHaveBeenCalledTimes(2);
  });

  it('reads a connector’s credential only of a kind a connector may read', async () => {
    const lookups = connectorLookupsOf({
      connector: () => Promise.resolve(manifest()),
      credential: (_, id) => Promise.resolve({ kind: id === 'cms' ? 'custom' : 'stripe', values: { token: 't' } })
    });

    expect(await lookups?.getCredential?.(1, 'cms')).toEqual({ token: 't' });
    await expect(lookups?.getCredential?.(1, 'billing')).rejects.toThrow('a connector reads only custom ones');
  });

  it('is none where the space gives no connectors', () => {
    expect(connectorLookupsOf({ credential: () => Promise.resolve(undefined) })).toBeUndefined();
    expect(connectorLookupsOf(undefined)).toBeUndefined();
  });
});

describe('actionLookupsOf', () => {
  it('hands an action back, and refuses one that is not a document a server can run', async () => {
    const lookups = actionLookupsOf({
      action: (_, id) =>
        Promise.resolve(id === 'quote' ? { id, document } : { id, document: { ...document, nodes: 'none' } })
    });

    expect(await lookups?.getAction(1, 'quote')).toEqual({ id: 'quote', document });
    await expect(lookups?.getAction(1, 'broken')).rejects.toThrow(/Action "broken" of space 1 is not a document/);
  });

  it('leaves a broken action out of a list rather than failing the whole of it', async () => {
    const lookups = actionLookupsOf({
      action: () => Promise.resolve(undefined),
      actions: () => Promise.resolve([{ id: 'quote', document }, { id: 'broken', document: {} }, 'nonsense'])
    });

    expect(await lookups?.listActions?.(1)).toEqual([{ id: 'quote', document }]);
  });

  it('refuses functions that are not what sdk-server builds', async () => {
    const lookups = actionLookupsOf({
      action: () => Promise.resolve(undefined),
      functions: () => Promise.resolve({ bundle: 'nope' })
    });

    await expect(lookups?.getFunctions?.(3)).rejects.toThrow(/functions of space 3/);
  });

  it('reads a run’s credentials of the kinds an action may read, and is none without actions', async () => {
    const lookups = actionLookupsOf({
      action: () => Promise.resolve(undefined),
      credential: (_, id) => Promise.resolve({ kind: id === 'mail' ? 'smtp' : 'github', values: { host: 'h' } })
    });

    expect(await lookups?.getCredential?.(1, 'mail')).toEqual({ host: 'h' });
    await expect(lookups?.getCredential?.(1, 'deploys')).rejects.toThrow('an action reads only');
    expect(actionLookupsOf({ data: () => Promise.resolve(undefined) })).toBeUndefined();
  });
});

describe('the code a deployment hands in', () => {
  it('takes drivers that query, and names the one that does not', () => {
    const mysql = { engine: 'mysql', query: () => Promise.resolve([]) };

    expect(dbDriversOf([mysql])).toEqual([mysql]);
    expect(dbDriversOf(undefined)).toBeUndefined();
    expect(() => dbDriversOf([mysql, { engine: 'pg' }])).toThrow('action.dbDrivers[1] is not a database driver');
  });

  it('takes a functions config with a runner that describes and invokes, and refuses one that does not', () => {
    const runner = { describe: () => Promise.resolve({}), invoke: () => Promise.resolve(null) };

    expect(functionsConfigOf({ runner, limits: { cpuMs: 50 } })).toEqual({ runner, limits: { cpuMs: 50 } });
    expect(functionsConfigOf(undefined)).toBeUndefined();
    expect(() => functionsConfigOf({ runner: { invoke: () => null } })).toThrow('`functions` is not what');
    // The plugins' server halves, by type: each a definition, as `loadFunctions` builds one.
    expect(functionsConfigOf({ plugins: { board: { routes: {} } } })).toEqual({ plugins: { board: { routes: {} } } });
    expect(() => functionsConfigOf({ plugins: { board: 'index.ts' } })).toThrow('`plugins` by type');
  });

  it('takes the origin OAuth providers send visitors back to, and refuses one that is not an origin', () => {
    expect(functionsConfigOf({ oauth: { callbackOrigin: 'https://127.0.0.1:8080' } })).toEqual({
      oauth: { callbackOrigin: 'https://127.0.0.1:8080' }
    });
    for (const written of ['https://example.com/', 'https://example.com/fn', 'example.com']) {
      expect(() => functionsConfigOf({ oauth: { callbackOrigin: written } })).toThrow(
        '`functions.oauth.callbackOrigin` is an origin'
      );
    }

    expect(() => functionsConfigOf({ oauth: { callbackOrigin: 8080 } })).toThrow('`oauth` with a `callbackOrigin`');
  });
});
