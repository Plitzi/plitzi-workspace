/**
 * Whether the server was already asked for `here` for this visitor (`markServerAsked`): asked once, a page they truly
 * may not see is drawn as its refusal rather than loaded again and again. A browser that keeps nothing cannot tell a
 * second load from a first, so it is drawn as the document says.
 */
const serverAskedKey = (visitor: string | undefined, here: string): string =>
  `plitzi:visitor-load:${visitor ?? ''}:${here}`;

export const serverAsked = (visitor: string | undefined, here: string): boolean => {
  try {
    return window.sessionStorage.getItem(serverAskedKey(visitor, here)) !== null;
  } catch {
    return true;
  }
};

export const markServerAsked = (visitor: string | undefined, here: string): boolean => {
  try {
    window.sessionStorage.setItem(serverAskedKey(visitor, here), '1');

    return true;
  } catch {
    return false;
  }
};

export const forgetServerAsked = (visitor: string, here: string): void => {
  try {
    window.sessionStorage.removeItem(serverAskedKey(visitor, here));
  } catch {
    // A browser that keeps nothing has nothing to forget.
  }
};
