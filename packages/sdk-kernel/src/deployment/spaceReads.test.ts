import { describe, expect, it, vi } from 'vitest';

import { DRAFT_REVISION, revisionResolverOf, withSpaceReads } from './spaceReads';

import type { SpaceAdapter } from '../types';
import type { SpaceRevision } from '@plitzi/sdk-shared';

const production = (revision: number): SpaceRevision => ({ environment: 'production', revision });

/** A space with revisions: what it was asked at is what it answers, and its latest revision is the test's to move. */
const versionedSpace = () => {
  const state: { latest: number | undefined } = { latest: 7 };
  const latestRevision = vi.fn(() => Promise.resolve(state.latest));
  const asked: SpaceRevision[] = [];
  const at = (revision: SpaceRevision) => {
    asked.push(revision);

    return revision;
  };
  const space = {
    latestRevision,
    action: (_spaceId: number, actionId: string, revision: SpaceRevision) =>
      Promise.resolve({ id: actionId, at: at(revision) }),
    actions: (_spaceId: number, revision: SpaceRevision) => Promise.resolve([{ id: 'listed', at: at(revision) }]),
    connector: (_spaceId: number, connectorId: string, revision: SpaceRevision) =>
      Promise.resolve({ id: connectorId, at: at(revision) }),
    functions: (_spaceId: number, revision: SpaceRevision) => Promise.resolve({ at: at(revision) }),
    pluginFunctions: (_spaceId: number, revision: SpaceRevision) => Promise.resolve({ at: at(revision) }),
    data: (_spaceId: number, revision: SpaceRevision) => Promise.resolve({ at: at(revision) })
  } satisfies SpaceAdapter;

  return { state, latestRevision, asked, space };
};

describe('revisionResolverOf', () => {
  it('reads the draft as the draft, and a revision a domain pins as that revision', async () => {
    const { space, latestRevision } = versionedSpace();
    const revisionOf = revisionResolverOf(space);

    expect(await revisionOf(1, DRAFT_REVISION)).toEqual(DRAFT_REVISION);
    expect(await revisionOf(1, production(3))).toEqual(production(3));
    expect(latestRevision).not.toHaveBeenCalled();
  });

  it('reads a domain that follows its environment (revision 0) at the environment’s latest', async () => {
    const { space, latestRevision } = versionedSpace();

    expect(await revisionResolverOf(space)(1, production(0))).toEqual(production(7));
    expect(latestRevision).toHaveBeenCalledWith(1, 'production');
  });

  it('answers no revision where the environment has nothing published', async () => {
    const { space, state } = versionedSpace();
    state.latest = undefined;

    expect(await revisionResolverOf(space)(1, production(0))).toBeUndefined();
  });

  it('asks once for the same revision of a run, and again for another run’s', async () => {
    const { space, latestRevision } = versionedSpace();
    const revisionOf = revisionResolverOf(space);
    const run = production(0);

    await Promise.all([revisionOf(1, run), revisionOf(1, run), revisionOf(1, run)]);
    expect(latestRevision).toHaveBeenCalledTimes(1);
    await revisionOf(1, production(0));
    expect(latestRevision).toHaveBeenCalledTimes(2);
  });

  it('keeps no failed ask: the next read asks again', async () => {
    const { space, latestRevision } = versionedSpace();
    latestRevision.mockRejectedValueOnce(new Error('the store is down'));
    const revisionOf = revisionResolverOf(space);
    const run = production(0);

    await expect(revisionOf(1, run)).rejects.toThrow('the store is down');
    expect(await revisionOf(1, run)).toEqual(production(7));
  });

  it('is one resolver for a space, its reader and any copy of either: one run reads one revision', async () => {
    const { space, latestRevision } = versionedSpace();
    const reader = withSpaceReads(space);
    const copy = { ...reader, flags: () => Promise.resolve({}) };
    const run = production(0);

    await reader.functions(1, run);
    await revisionResolverOf(reader)(1, run);
    await revisionResolverOf(copy)(1, run);
    await revisionResolverOf(space)(1, run);

    expect(latestRevision).toHaveBeenCalledTimes(1);
  });

  it('reads revision 0 as it is for a space that keeps no revisions', async () => {
    const space: SpaceAdapter = { action: () => Promise.resolve(undefined) };

    expect(await revisionResolverOf(space)(1, production(0))).toEqual(production(0));
  });
});

describe('withSpaceReads', () => {
  it('reads every versioned member at the revision the request resolves to', async () => {
    const { space, asked } = versionedSpace();
    const read = withSpaceReads(space);
    const run = production(0);

    await read.action(1, 'a', run);
    await read.actions(1, run);
    await read.connector(1, 'cms', run);
    await read.functions(1, run);
    await read.pluginFunctions(1, run);
    await read.data(1, run);

    expect(asked).toEqual(Array.from({ length: 6 }, () => production(7)));
  });

  it('reads nothing where the environment has nothing published: no action, no list, no code, no data', async () => {
    const { space, state, asked } = versionedSpace();
    state.latest = undefined;
    const read = withSpaceReads(space);
    const run = production(0);

    expect(await read.action(1, 'a', run)).toBeUndefined();
    expect(await read.actions(1, run)).toEqual([]);
    expect(await read.connector(1, 'cms', run)).toBeUndefined();
    expect(await read.functions(1, run)).toBeUndefined();
    expect(await read.pluginFunctions(1, run)).toBeUndefined();
    expect(await read.data(1, run)).toBeUndefined();
    expect(asked).toEqual([]);
  });

  it('finds one action in the list when the space gives the list alone', async () => {
    const actions = vi.fn(() =>
      Promise.resolve([
        { id: 'a', document: 'first' },
        { id: 'b', document: 'second' }
      ])
    );
    const space: SpaceAdapter = { actions };
    const read = withSpaceReads(space);

    expect(await read.action?.(1, 'b', DRAFT_REVISION)).toEqual({ id: 'b', document: 'second' });
    expect(await read.action?.(1, 'missing', DRAFT_REVISION)).toBeUndefined();
  });

  it('reads one action through `action` when the space gives it, never listing them all', async () => {
    const actions = vi.fn(() => Promise.resolve([]));
    const action = vi.fn<(spaceId: number, actionId: string, at: SpaceRevision) => Promise<{ id: string }>>(
      (_spaceId, actionId) => Promise.resolve({ id: actionId })
    );
    const read = withSpaceReads({ action, actions } satisfies SpaceAdapter);

    await read.action(1, 'a', DRAFT_REVISION);

    expect(action).toHaveBeenCalledOnce();
    expect(actions).not.toHaveBeenCalled();
  });

  it('leaves out what the space does not give, and the rest as it is', () => {
    const resolve = () => Promise.resolve({ spaceId: 1, environment: 'main' as const, revision: 0 });
    const space: SpaceAdapter = { resolve };
    const read = withSpaceReads(space);

    expect(read.resolve).toBe(resolve);
    expect(read.action).toBeUndefined();
    expect(read.functions).toBeUndefined();
  });

  it('is the same reader for the same space, and reads a reader — or a copy of one — no further', async () => {
    const { space, latestRevision } = versionedSpace();
    const read = withSpaceReads(space);

    expect(withSpaceReads(space)).toBe(read);
    expect(withSpaceReads(read)).toBe(read);
    const copy = withSpaceReads({ ...read, flags: () => Promise.resolve({}) });
    await copy.functions(1, production(0));
    expect(latestRevision).toHaveBeenCalledTimes(1);
  });
});
