import { closest } from '../suggest';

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
