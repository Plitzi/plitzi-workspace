/** What holds nothing: `null`, `undefined`, and a string, a list, a `Map`, a `Set` or an object without entries. */
export function isEmpty(value: unknown): boolean {
  if (value === null || value === undefined) {
    return true;
  }

  if (typeof value === 'string' || Array.isArray(value)) {
    return value.length === 0;
  }

  if (value instanceof Map || value instanceof Set) {
    return value.size === 0;
  }

  return typeof value === 'object' && Object.keys(value).length === 0;
}
