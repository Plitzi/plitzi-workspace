import type { ActionKvStore } from '@plitzi/sdk-shared/functions';

/**
 * `store`, telling `wrote` after every call that changed what it keeps — not one that read, nor a swap that lost its
 * race, nor a change that wrote nothing: what the pages drawn from the space's data no longer hold
 * (`ActionsConfig.onDataChanged`). Told once per write; whoever listens gathers them.
 */
export const notingWrites = (store: ActionKvStore, wrote: () => void): ActionKvStore => {
  const after = async <T>(write: Promise<T>, changed: (result: T) => boolean = () => true): Promise<T> => {
    const result = await write;
    if (changed(result)) {
      wrote();
    }

    return result;
  };

  return {
    get: key => store.get(key),
    listRange: (list, range) => store.listRange(list, range),
    set: (key, value, ttlSeconds) => after(store.set(key, value, ttlSeconds)),
    delete: key => after(store.delete(key)),
    increment: (key, amount, ttlSeconds) => after(store.increment(key, amount, ttlSeconds)),
    swap: (key, expected, next, ttlSeconds) => after(store.swap(key, expected, next, ttlSeconds), Boolean),
    listPut: (list, entry, options) => after(store.listPut(list, entry, options), put => put.stored),
    listRemove: (list, id) => after(store.listRemove(list, id), Boolean),
    listSwap: (list, id, expected, next) => after(store.listSwap(list, id, expected, next), Boolean),
    listChange: (list, id, change) => after(store.listChange(list, id, change), entry => entry !== undefined),
    change: (key, change, lifetime) => after(store.change(key, change, lifetime), value => value !== undefined)
  };
};
