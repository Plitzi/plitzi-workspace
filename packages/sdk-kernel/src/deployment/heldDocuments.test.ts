import { describe, expect, it, vi } from 'vitest';

import { EMPTY_SCHEMA } from '@plitzi/sdk-shared/schema';

import { HELD_DOCUMENTS, withHeldDocuments } from './heldDocuments';

import type { SpaceAdapter } from '../types';
import type { OfflineDataRaw } from '@plitzi/sdk-shared';

const documentOf = (title: string): OfflineDataRaw => ({
  schema: EMPTY_SCHEMA.schema,
  // What tells one read from another: the stylesheet it was read with.
  style: { ...EMPTY_SCHEMA.style, cache: title }
});

/** A space whose document and version a test moves by hand, counting the reads. */
const spaceOf = () => {
  const state = { version: 'v1' as string | undefined, title: 'first' };
  const document = vi.fn((spaceId: number, environment: string, revision?: number) =>
    Promise.resolve(documentOf(`${state.title}:${String(spaceId)}:${environment}:${String(revision ?? 0)}`))
  );
  const version = vi.fn(() => Promise.resolve(state.version));

  return { state, document, version, space: { document, version } satisfies SpaceAdapter };
};

describe('withHeldDocuments', () => {
  it('answers the same parsed document while its version holds, reading it once', async () => {
    const { space, document } = spaceOf();
    const held = withHeldDocuments(space);

    const first = await held.document(1, 'production');
    const second = await held.document(1, 'production');

    expect(second).toBe(first);
    expect(document).toHaveBeenCalledTimes(1);
  });

  it('reads the document again once its version moves', async () => {
    const { space, state, document } = spaceOf();
    const held = withHeldDocuments(space);
    await held.document(1, 'production');

    state.version = 'v2';
    state.title = 'edited';

    expect(await held.document(1, 'production')).toMatchObject({ style: { cache: 'edited:1:production:0' } });
    expect(document).toHaveBeenCalledTimes(2);
  });

  it('holds each space, environment and revision apart', async () => {
    const { space, document } = spaceOf();
    const held = withHeldDocuments(space);

    await held.document(1, 'production');
    await held.document(1, 'production', 3);
    await held.document(1, 'main');
    await held.document(2, 'production');

    expect(document).toHaveBeenCalledTimes(4);
  });

  it('answers no document where the version says there is none, and forgets the one it held', async () => {
    const { space, state, document } = spaceOf();
    const held = withHeldDocuments(space);
    await held.document(1, 'production');

    state.version = undefined;

    expect(await held.document(1, 'production')).toBeUndefined();
    state.version = 'v1';
    await held.document(1, 'production');
    expect(document).toHaveBeenCalledTimes(2);
  });

  it('shares one read among the requests that arrive while it is in flight', async () => {
    const { space, document } = spaceOf();
    const held = withHeldDocuments(space);

    const [a, b] = await Promise.all([held.document(1, 'production'), held.document(1, 'production')]);

    expect(a).toBe(b);
    expect(document).toHaveBeenCalledTimes(1);
  });

  it('keeps no failed read: the next request reads again', async () => {
    const { space, document } = spaceOf();
    document.mockRejectedValueOnce(new Error('the store is down'));
    const held = withHeldDocuments(space);

    await expect(held.document(1, 'production')).rejects.toThrow('the store is down');
    expect(await held.document(1, 'production')).toBeDefined();
    expect(document).toHaveBeenCalledTimes(2);
  });

  // The version is asked of the space's store on every request: that store gone, a space failed every page it had
  // already drawn, though the document was right here.
  it('answers the document it holds while its version cannot be read, and asks again on the next request', async () => {
    const { space, version, document } = spaceOf();
    const held = withHeldDocuments(space);
    const first = await held.document(1, 'production');
    version.mockRejectedValueOnce(new Error('the store is down'));

    expect(await held.document(1, 'production')).toBe(first);
    expect(await held.document(1, 'production')).toBe(first);
    expect(version).toHaveBeenCalledTimes(3);
    expect(document).toHaveBeenCalledTimes(1);
  });

  it('fails as its version does when it holds nothing for it', async () => {
    const { space, version } = spaceOf();
    version.mockRejectedValueOnce(new Error('the store is down'));

    await expect(withHeldDocuments(space).document(1, 'production')).rejects.toThrow('the store is down');
  });

  it(`holds at most ${String(HELD_DOCUMENTS)} documents, dropping the one read longest ago`, async () => {
    const { space, document } = spaceOf();
    const held = withHeldDocuments(space);

    for (let spaceId = 1; spaceId <= HELD_DOCUMENTS; spaceId++) {
      await held.document(spaceId, 'production');
    }
    // The first is read again, so the second is now the one read longest ago.
    await held.document(1, 'production');
    await held.document(HELD_DOCUMENTS + 1, 'production');
    document.mockClear();

    await held.document(1, 'production');
    expect(document).not.toHaveBeenCalled();
    await held.document(2, 'production');
    expect(document).toHaveBeenCalledTimes(1);
  });

  it('is the same holder for the same space, and holds a holder no further', () => {
    const { space } = spaceOf();
    const held = withHeldDocuments(space);

    expect(withHeldDocuments(space)).toBe(held);
    expect(withHeldDocuments(held)).toBe(held);
    const copy = { ...held, data: () => Promise.resolve({}) };
    expect(withHeldDocuments(copy)).toBe(copy);
  });

  it('leaves a space without a version as it is: its document is asked every time', () => {
    const document = () => Promise.resolve(documentOf('plain'));
    const space: SpaceAdapter = { document };

    expect(withHeldDocuments(space)).toBe(space);
  });
});
