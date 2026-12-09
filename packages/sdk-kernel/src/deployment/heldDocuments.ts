import type { SpaceAdapter } from '../types';
import type { OfflineDataRaw } from '@plitzi/sdk-shared';

/** Documents held at once, by space, environment and revision: the ones being served, a handful at a time. */
export const HELD_DOCUMENTS = 32;

type Held = { version: string; data: Promise<OfflineDataRaw | undefined> };

/** Each space's holder, so every part of a server reading the same space shares what it holds. */
const holders = new WeakMap<SpaceAdapter, SpaceAdapter>();
/** The documents already held: a space copied from a holder (`{ ...held, data }`) keeps holding through them. */
const heldReads = new WeakSet<NonNullable<SpaceAdapter['document']>>();

const heldDocument = (
  read: NonNullable<SpaceAdapter['document']>,
  versionOf: NonNullable<SpaceAdapter['version']>
): NonNullable<SpaceAdapter['document']> => {
  // Most recently used last, so the first key is the one read longest ago.
  const held = new Map<string, Held>();

  const answer: NonNullable<SpaceAdapter['document']> = async (spaceId, environment, revision) => {
    const key = `${String(spaceId)}:${environment}:${String(revision ?? 0)}`;
    let version: string | undefined;
    try {
      version = await versionOf(spaceId, environment, revision);
    } catch (error) {
      // The store that says what the document is at cannot answer: the one held is served as it was, and asked about
      // again on the next request. Failing, a space whose database was gone failed every page it had already drawn.
      const kept = held.get(key);
      if (kept) {
        return kept.data;
      }

      throw error;
    }

    if (version === undefined) {
      held.delete(key);

      return undefined;
    }

    const current = held.get(key);
    held.delete(key);
    if (current?.version === version) {
      held.set(key, current);

      return current.data;
    }

    const data = read(spaceId, environment, revision);
    const entry: Held = { version, data };
    held.set(key, entry);
    if (held.size > HELD_DOCUMENTS) {
      const [oldest] = held.keys();
      held.delete(oldest);
    }

    // A read that failed is not kept: the next request reads again rather than being handed the failure.
    data.catch(() => {
      if (held.get(key) === entry) {
        held.delete(key);
      }
    });

    return data;
  };
  heldReads.add(answer);

  return answer;
};

/**
 * The space with its documents held in this process by what they were at (`space.version`): a request asks only whether
 * the document changed and is answered the object already parsed — the same object across requests, never mutated by
 * whoever reads it. A change is read through `document`, and the requests that arrive meanwhile wait for that one read.
 * A version that cannot be read — the store gone — answers the document held, when there is one.
 *
 * A space without `version` (or without `document`) is answered as it is. The same space always gets the same holder,
 * and a holder — or a copy of one — is held no further, so the page server, the actions engine and whatever else reads
 * it share one.
 */
export const withHeldDocuments = <S extends SpaceAdapter>(space: S): S => {
  const { document, version } = space;
  if (!document || !version || heldReads.has(document)) {
    return space;
  }

  const existing = holders.get(space);
  if (existing) {
    // The holder made of this very space, which has the same members with `document` held.
    return existing as S;
  }

  const held: S = { ...space, document: heldDocument(document, version) };
  holders.set(space, held);

  return held;
};
