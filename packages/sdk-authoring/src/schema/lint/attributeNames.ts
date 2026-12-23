import { closest } from '../suggest';

import type { ElementSpec } from '../types';

/**
 * HTML attributes an element reads under a name of its own: written as HTML names it, it is that one — the same
 * values, read where the element reads them (an image's `loading` is its `loadMode`). Too far apart for a typo's edit
 * distance, so said by name.
 */
const HTML_ATTRIBUTE_NAMES: Readonly<Record<string, string>> = { loading: 'loadMode' };

/** The attribute an unknown one was meant to be, among those the element reads: its HTML name's, or a typo's. */
export const meantAttribute = (name: string, names: readonly string[]): string | undefined => {
  const html = Object.hasOwn(HTML_ATTRIBUTE_NAMES, name) ? HTML_ATTRIBUTE_NAMES[name] : undefined;

  return html && names.includes(html) ? html : closest(name, names);
};

/**
 * What an element says of itself beside its attributes. Written among them it is read by nothing, and the refusal that
 * only listed the attributes sent an agent looking for `runtime` in a list that has none — while the next one asked for it.
 */
const OWN_FIELDS = new Set<string>([
  'anchor',
  'as',
  'bind',
  'children',
  'class',
  'css',
  'defer',
  'flag',
  'flows',
  'from',
  'loadStrategy',
  'motion',
  'runtime',
  'slots',
  'states',
  'variant',
  'visible'
] satisfies (keyof ElementSpec)[]);

/** Where a field of the element written as an attribute goes, or nothing when it is no field of its own. */
export const ownFieldHint = (name: string, value: unknown): string =>
  OWN_FIELDS.has(name)
    ? ` \`${name}\` is the element's own, beside its \`attributes\`, not one of them: \`${name}: ${typeof value === 'string' ? `'${value}'` : '…'}\`.`
    : '';
