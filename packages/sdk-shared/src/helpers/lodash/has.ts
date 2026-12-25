import { toPath } from './shared';

import type { Path } from './shared';

const holds = (value: unknown): value is object =>
  (typeof value === 'object' && value !== null) || typeof value === 'function';

/** Whether every key of the path is there, own or inherited — a value that holds no keys holds none of them, and
 * what is no path is nowhere. */
export function has(obj: object | null | undefined, path: Path): boolean {
  const keys = toPath(path);
  let current: unknown = obj;
  for (const key of keys) {
    if (!holds(current) || !(key in current)) {
      return false;
    }

    current = Reflect.get(current, key);
  }

  return keys.length > 0;
}
