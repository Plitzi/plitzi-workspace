import { digest } from '@plitzi/sdk-authoring';
import { canonicalJson } from '@plitzi/sdk-shared/helpers';

import type { Schema, Style } from '@plitzi/sdk-shared';

/** Worked out once for each document as it stands: an edit makes another. */
const prints = new WeakMap<object, string>();

const printOf = (document: object, said: object): string => {
  const print = prints.get(document) ?? digest(canonicalJson(said), 24);
  prints.set(document, print);

  return print;
};

/**
 * What tells a space from the same one changed: its pages, its settings and its styles, whoever changed them — not its
 * tests, which are told apart one by one, nor the stylesheet made of its styles. How a test went is only known of the
 * space it was played on.
 */
export const spaceFingerprint = (schema: Schema, style: Style): string => {
  const { tests: _tests, ...space } = schema;
  const { cache: _cache, cacheHref: _cacheHref, ...looks } = style;

  return `${printOf(schema, space)}${printOf(style, looks)}`;
};
