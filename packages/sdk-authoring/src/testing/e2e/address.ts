/**
 * The address a journey expects the page to be at: a path of the space, and — when it names some — parameters of its
 * query. What a run cannot know beforehand is left open: a part written `:id` is whatever stands there, and a parameter
 * the expectation does not name may be anything.
 */

/** A base no address keeps: a path is read against it, as a browser reads a link. */
const ANYWHERE = 'http://page.invalid';

const partsOf = (path: string): string[] => path.split('/').filter(part => part !== '');

/** A part as a person writes it: `%C3%B1` is ñ — and one that is no encoding, as it is. */
const plain = (part: string): string => {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
};

/** Whether the page is where a journey expects it. */
export const addressHolds = (expected: string, address: string): boolean => {
  const [wanted, now] = [new URL(expected, ANYWHERE), new URL(address, ANYWHERE)];
  const [parts, found] = [partsOf(wanted.pathname), partsOf(now.pathname)];

  return (
    parts.length === found.length &&
    parts.every((part, index) => part.startsWith(':') || plain(part) === plain(found[index])) &&
    [...wanted.searchParams].every(([name, value]) => now.searchParams.getAll(name).includes(value))
  );
};

/** Why an address is none a page of the space can be at — or nothing when it is one. */
export const addressProblem = (expected: string): string | undefined => {
  if (!expected.startsWith('/') || expected.startsWith('//')) {
    return `"${expected}" is no address of the space — a path from its root: /pricing, /r/:slug, /search?q=tea`;
  }

  return expected.includes('#')
    ? `"${expected}" names a section of the page, and an address is held without one — ${expected.replace(/#.*$/, '')}, and check that the section is shown`
    : undefined;
};
