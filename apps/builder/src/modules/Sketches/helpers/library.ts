/** What the library's tiles carry when dragged onto the sketch, by what they are. */
export const LIBRARY_DRAG = {
  block: 'application/x-plitzi-sketch-block',
  template: 'application/x-plitzi-sketch-template',
  kept: 'application/x-plitzi-sketch-kept',
  /** An object of a kind, off the tray. */
  object: 'application/x-plitzi-sketch-object',
  note: 'application/x-plitzi-sketch-note'
} as const;

export type LibraryDragKind = keyof typeof LIBRARY_DRAG;

/** What a drag from the library carries, if it is one. */
export const libraryDragOf = (data: DataTransfer): { kind: LibraryDragKind; id: string } | undefined => {
  for (const kind of ['block', 'template', 'kept', 'object', 'note'] as const) {
    const id = data.getData(LIBRARY_DRAG[kind]);
    if (id !== '') {
      return { kind, id };
    }
  }

  return undefined;
};

/** Whether a drag over the sketch comes from the library: its data is read only on the drop. */
export const isLibraryDrag = (data: DataTransfer): boolean =>
  Object.values(LIBRARY_DRAG).some(type => data.types.includes(type));

const FAVOURITES_KEY = 'plitzi:sketch-library:favourites';

/** The blocks this person starred, first in their library: kept in their browser, nothing if it keeps nothing. */
export const readFavourites = (): string[] => {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(FAVOURITES_KEY) ?? '[]');

    return Array.isArray(kept) ? kept.filter((each): each is string => typeof each === 'string') : [];
  } catch {
    return [];
  }
};

export const keepFavourites = (ids: readonly string[]): void => {
  try {
    localStorage.setItem(FAVOURITES_KEY, JSON.stringify(ids));
  } catch {
    // A browser that keeps nothing keeps no stars: the library still works, unstarred.
  }
};

/** Whether something of the library is found by what is typed: every word in its name, what it is for or its section. */
export const libraryMatches = (query: string, ...said: readonly string[]): boolean => {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const text = said.join(' ').toLowerCase();

  return words.every(word => text.includes(word));
};
