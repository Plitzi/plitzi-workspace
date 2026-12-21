import { deepEqual, isRecord } from '@plitzi/sdk-shared/helpers';

/** GraphQL answers `null` for what a document does not have: the same as absent. */
const withoutNulls = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(withoutNulls);
  }

  if (!isRecord(value)) {
    return value ?? undefined;
  }

  return Object.fromEntries(
    Object.entries(value)
      .filter(([, each]) => each !== null && each !== undefined)
      .map(([key, each]) => [key, withoutNulls(each)])
  );
};

/**
 * Whether a document just read says anything the one held does not, of the parts it was asked for. `cache` is left out:
 * the CSS written from the rest of the style, by whoever saved it last.
 */
export const documentsDiffer = (held: object, read: object): boolean => {
  const kept = new Map<string, unknown>(Object.entries(held));

  return Object.entries(read).some(
    ([key, value]) => key !== 'cache' && !deepEqual(withoutNulls(kept.get(key)), withoutNulls(value))
  );
};
