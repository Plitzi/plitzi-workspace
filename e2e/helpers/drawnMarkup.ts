/** What the server drew of the space, out of a whole document: from the page's root to the scripts that follow it. */
export const drawnMarkup = (html: string): string => {
  const drawn = /<div id="plitzi"[^>]*>([\s\S]*?)<script/.exec(html)?.[1];
  if (drawn === undefined) {
    throw new Error('The document has no page in it: no element with the id "plitzi" before a script');
  }

  return drawn;
};
