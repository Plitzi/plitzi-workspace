import { withHeldDocuments } from './heldDocuments';
import { isRecord } from '../data/isRecord';

import type { HeldDocumentsOptions } from './heldDocuments';
import type { SpaceAdapter } from '../types';
import type { SpaceRevision } from '@plitzi/sdk-shared';

/** The draft: what an edit changes at once, and what a read that names no revision reads. */
export const DRAFT_REVISION: SpaceRevision = { environment: 'main', revision: 0 };

/** Which revision a read of a space is at, concrete — or none, where the environment has nothing published. */
export type RevisionResolver = (spaceId: number, at: SpaceRevision) => Promise<SpaceRevision | undefined>;

/**
 * One resolver per `latestRevision`, not per object: a space, the reader made of it and any copy of either share the
 * function, so every read of one run — its members, the tenants' contract — is answered at the same revision.
 */
const resolvers = new WeakMap<NonNullable<SpaceAdapter['latestRevision']>, RevisionResolver>();

/** A space that keeps no revisions is read at what it was asked. */
const asAsked: RevisionResolver = (_spaceId, at) => Promise.resolve(at);

/**
 * Where a read asked at `at` is answered from — the rule every deployment with revisions follows, said once:
 *
 * - the draft (`main`) is the draft, and a revision a domain pins is that revision;
 * - `revision: 0` in a published environment is a domain that follows it: the environment's latest revision
 *   (`space.latestRevision`), the one its page is drawn from — so a page and the code it runs ship together, and an edit
 *   of the draft is never live on a published domain before it is published. None published: no revision, and nothing
 *   is read;
 * - a space that keeps no revisions (no `latestRevision`) is read at what it was asked.
 *
 * Asked once per revision a run carries: every member a run reads at the same `at` reads the same revision, even when a
 * publish lands in the middle of it.
 */
export const revisionResolverOf = (space: SpaceAdapter): RevisionResolver => {
  const { latestRevision } = space;
  if (!latestRevision) {
    return asAsked;
  }

  const existing = resolvers.get(latestRevision);
  if (existing) {
    return existing;
  }

  const asked = new WeakMap<SpaceRevision, Map<number, Promise<SpaceRevision | undefined>>>();
  const resolver: RevisionResolver = (spaceId, at) => {
    if (at.environment === 'main' || at.revision > 0) {
      return Promise.resolve(at);
    }

    const bySpace = asked.get(at) ?? new Map<number, Promise<SpaceRevision | undefined>>();
    asked.set(at, bySpace);
    const known = bySpace.get(spaceId);
    if (known) {
      return known;
    }

    const resolved = latestRevision(spaceId, at.environment).then(revision =>
      revision === undefined ? undefined : { environment: at.environment, revision }
    );
    bySpace.set(spaceId, resolved);
    // A failed ask is not kept: the next read asks again.
    resolved.catch(() => {
      if (bySpace.get(spaceId) === resolved) {
        bySpace.delete(spaceId);
      }
    });

    return resolved;
  };
  resolvers.set(latestRevision, resolver);

  return resolver;
};

/** The members already read through a resolver: a space copied from a reader keeps reading through them. */
const resolvedReads = new WeakSet<object>();
const readers = new WeakMap<SpaceAdapter, SpaceAdapter>();

const marked = <F extends object>(read: F): F => {
  resolvedReads.add(read);

  return read;
};

/** One action of the list the space answers, by id — what `action` is when the space gives only `actions`. */
const actionFromList =
  (list: NonNullable<SpaceAdapter['actions']>): NonNullable<SpaceAdapter['action']> =>
  async (spaceId, actionId, at) =>
    (await list(spaceId, at)).find(entry => isRecord(entry) && entry.id === actionId);

/**
 * The space as the server reads it — one rule for every server, so a deployment says only where its data is:
 *
 * - its documents held by version (`withHeldDocuments`), and shared through the deployment's Redis when given (`held`);
 * - what a run reads of it — `action`, `actions`, `connector`, `functions`, `pluginFunctions`, `data` — read at a
 *   concrete revision (`revisionResolverOf`), and not read at all where the environment has nothing published;
 * - one action found in `actions` when the space gives no `action` of its own; given, it is read alone (a store that
 *   reads one row is spared listing them all).
 *
 * The same space always gets the same reader, and a reader — or a copy of one — is read through no further.
 */
export const withSpaceReads = <S extends SpaceAdapter>(declared: S, held: HeldDocumentsOptions = {}): S => {
  const existing = readers.get(declared);
  if (existing) {
    // The reader made of this very space, which has the same members, read through.
    return existing as S;
  }

  const space = withHeldDocuments(declared, held);
  const revisionOf = revisionResolverOf(declared);
  const { action, actions, connector, functions, pluginFunctions, data } = space;
  /** Whether a member is the space's own, not yet read through a resolver. */
  const fresh = (read: object | undefined): boolean => read !== undefined && !resolvedReads.has(read);

  const readActions =
    actions && fresh(actions)
      ? marked<NonNullable<SpaceAdapter['actions']>>(async (spaceId, at) => {
          const revision = await revisionOf(spaceId, at);

          return revision ? actions(spaceId, revision) : [];
        })
      : actions;
  const readAction =
    action && fresh(action)
      ? marked<NonNullable<SpaceAdapter['action']>>(async (spaceId, actionId, at) => {
          const revision = await revisionOf(spaceId, at);

          return revision ? action(spaceId, actionId, revision) : undefined;
        })
      : (action ?? (readActions ? marked(actionFromList(readActions)) : undefined));
  const readConnector =
    connector && fresh(connector)
      ? marked<NonNullable<SpaceAdapter['connector']>>(async (spaceId, connectorId, at) => {
          const revision = await revisionOf(spaceId, at);

          return revision ? connector(spaceId, connectorId, revision) : undefined;
        })
      : connector;
  /** A member read with the space's id and a revision alone. */
  const atRevision = <T>(
    read: ((spaceId: number, at: SpaceRevision) => Promise<T>) | undefined
  ): ((spaceId: number, at: SpaceRevision) => Promise<T | undefined>) | undefined =>
    read && fresh(read)
      ? marked(async (spaceId: number, at: SpaceRevision) => {
          const revision = await revisionOf(spaceId, at);

          return revision ? read(spaceId, revision) : undefined;
        })
      : read;

  const reader: S = {
    ...space,
    ...(readAction ? { action: readAction } : {}),
    ...(readActions ? { actions: readActions } : {}),
    ...(readConnector ? { connector: readConnector } : {}),
    ...(functions ? { functions: atRevision(functions) } : {}),
    ...(pluginFunctions ? { pluginFunctions: atRevision(pluginFunctions) } : {}),
    ...(data ? { data: atRevision(data) } : {})
  };
  readers.set(declared, reader);
  readers.set(reader, reader);

  return reader;
};
