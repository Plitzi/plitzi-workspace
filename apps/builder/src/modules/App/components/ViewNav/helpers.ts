/**
 * The section a link opens a view at (`?panel=<view>&section=<id>`), among the view's own — taken from the address as it
 * is read, so the view opens there once and the person's own choice is kept after.
 */
export const takeAskedSection = (view: string, sections: readonly string[]): string | undefined => {
  const url = new URL(window.location.href);
  const asked = url.searchParams.get('section');
  if (url.searchParams.get('panel') !== view || asked === null || !sections.includes(asked)) {
    return undefined;
  }

  url.searchParams.delete('section');
  window.history.replaceState(window.history.state, '', url);

  return asked;
};
