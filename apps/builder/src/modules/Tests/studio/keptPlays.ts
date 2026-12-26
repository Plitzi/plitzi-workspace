import { canonicalJson } from '@plitzi/sdk-shared/helpers';

import { packed } from './packedText';
import { thumbnailFor } from './thumbnails';

import type { Text } from './packedText';
import type { PagePicture } from './pagePicture';
import type { PicturesOfTest } from './pictures';
import type { PlayedTest } from './TestStudioContext';
import type { E2eTest } from '@plitzi/sdk-shared';

/**
 * How each test went the last time it was played, and its pictures, kept in the browser: there again after a reload.
 * Those of a test changed since, or older than a week, are not shown and are deleted — so is what is past the most kept,
 * the oldest first. How it went is of the space it was played on (`FlowState`'s `space`): of one changed since, it is said
 * so. It is a cache: where the browser keeps nothing (a private window, a full disk), it lasts until the reload.
 */

/** Where they are kept; its version goes up when what is kept of a test or how it is told changes: the old ones go. */
const NAME = 'plitzi-tests';
const VERSION = 2;
const STORE = 'tests';

const LONGEST_MS = 7 * 24 * 60 * 60 * 1000;
const MOST_TESTS = 300;

export type KeptTest = {
  key: string;
  /** The space, and where of it: its draft, or a branch. */
  place: string;
  id: string;
  /** The test they are of, as it was: of another, they are not its pictures. */
  of: string;
  /** When it was last written. */
  at: number;
  /** How it went; none for one recorded and not played. */
  played?: PlayedTest;
  pictures: Partial<Record<string, { picture: PagePicture; small?: string }>>;
};

/** All a test is that its pictures depend on: not its name, nor how it is sorted. */
export const fingerprintOf = ({ title: _title, tags: _tags, ...test }: E2eTest): string => canonicalJson(test);

/** Of those kept in a place, the ones that are still of its tests, and the ones to delete. */
export const sorted = (
  kept: readonly KeptTest[],
  tests: readonly E2eTest[],
  now: number
): { current: KeptTest[]; gone: KeptTest[] } => {
  const prints = new Map(tests.map(test => [test.id, fingerprintOf(test)]));
  const isCurrent = ({ id, of, at }: KeptTest) => prints.get(id) === of && now - at < LONGEST_MS;

  return { current: kept.filter(isCurrent), gone: kept.filter(each => !isCurrent(each)) };
};

export type PlayToKeep = { pictures: PicturesOfTest; played?: PlayedTest | undefined };

/** Each picture as it is kept: packed once, however many times its test is written. */
const packs = new WeakMap<PagePicture, Promise<PagePicture>>();

/** A test with how it went and its pictures, as it is kept. Pages of one head hold it once. */
export const keptTest = async (
  place: string,
  test: E2eTest,
  { pictures, played }: PlayToKeep,
  at: number
): Promise<KeptTest> => {
  const heads = new Map<Text, Promise<Blob>>();
  const packOf = async (picture: PagePicture): Promise<PagePicture> => {
    if (picture.kind === 'image') {
      return picture;
    }

    const head = heads.get(picture.head) ?? packed(picture.head);
    heads.set(picture.head, head);

    return { ...picture, head: await head, body: await packed(picture.body) };
  };
  const entries = Object.entries(pictures).flatMap(([step, picture]) => (picture ? [[step, picture] as const] : []));
  const written = entries.map(async ([step, picture]) => {
    const pack = packs.get(picture) ?? packOf(picture);
    packs.set(picture, pack);
    const small = thumbnailFor(picture);

    return [step, { picture: await pack, ...(small ? { small } : {}) }] as const;
  });

  return {
    key: `${place}:${test.id}`,
    place,
    id: test.id,
    of: fingerprintOf(test),
    at,
    ...(played ? { played } : {}),
    pictures: Object.fromEntries(await Promise.all(written))
  };
};

const answerOf = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('The browser did not answer.'));
  });

let opened: Promise<IDBDatabase> | undefined;

const open = (): Promise<IDBDatabase> => {
  opened ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(NAME, VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (database.objectStoreNames.contains(STORE)) {
        database.deleteObjectStore(STORE);
      }

      const store = database.createObjectStore(STORE, { keyPath: 'key' });
      store.createIndex('place', 'place');
      store.createIndex('at', 'at');
    };

    request.onsuccess = () => {
      const database = request.result;
      const close = () => {
        database.close();
        opened = undefined;
      };
      // Another tab with a later builder asks for the place: it is given.
      database.onversionchange = close;
      database.onclose = close;
      resolve(database);
    };

    request.onerror = () => reject(request.error ?? new Error('The browser keeps nothing here.'));
    request.onblocked = () => reject(new Error('Another tab holds what is kept.'));
  });

  return opened;
};

const storeFor = async (mode: IDBTransactionMode): Promise<IDBObjectStore> =>
  (await open()).transaction(STORE, mode).objectStore(STORE);

/** What is too old, or past the most kept, deleted: of every space, so none is left behind by one not opened again. */
const sweep = async (now: number): Promise<void> => {
  const store = await storeFor('readwrite');
  const oldestFirst = await answerOf(store.index('at').getAllKeys());
  const old = await answerOf(store.index('at').getAllKeys(IDBKeyRange.upperBound(now - LONGEST_MS)));
  oldestFirst.slice(0, Math.max(old.length, oldestFirst.length - MOST_TESTS)).forEach(key => store.delete(key));
};

/** What is kept of the tests of a place, as they are now. None where the browser keeps nothing. */
export const readKept = async (place: string, tests: readonly E2eTest[]): Promise<KeptTest[]> => {
  try {
    const now = Date.now();
    await sweep(now);
    const store = await storeFor('readwrite');
    const kept = await answerOf(store.index('place').getAll(place) as IDBRequest<KeptTest[]>); // All `keep` writes there.
    const { current, gone } = sorted(kept, tests, now);
    gone.forEach(({ key }) => store.delete(key));

    return current;
  } catch {
    return [];
  }
};

/** How a test went and its pictures kept, in place of those it had. */
export const keep = async (place: string, test: E2eTest, play: PlayToKeep): Promise<void> => {
  try {
    const kept = await keptTest(place, test, play, Date.now());
    await answerOf((await storeFor('readwrite')).put(kept));
  } catch {
    // Not kept: they are shown until the reload.
  }
};
