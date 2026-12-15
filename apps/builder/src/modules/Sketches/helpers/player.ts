/** How far ↑ and ↓ scroll a page played, in screen pixels: a few lines at a time, as a page's own arrows do. */
export const PLAY_SCROLL_STEP = 120;

/** The page `step` away from `pageId` in the sketch's order of its pages — none past either end. */
export const pageBeside = (order: readonly string[], pageId: string, step: -1 | 1): string | undefined => {
  const index = order.indexOf(pageId);
  const next = index + step;

  return index === -1 || next < 0 || next >= order.length ? undefined : order[next];
};

/** What an arrow does while a flow plays: ← → the page before or after, ↑ ↓ scroll the one shown. */
export type PlayKey = { go: -1 | 1 } | { scroll: -1 | 1 };

export const playKeyOf = (key: string): PlayKey | undefined => {
  switch (key) {
    case 'ArrowLeft':
      return { go: -1 };
    case 'ArrowRight':
      return { go: 1 };
    case 'ArrowUp':
      return { scroll: -1 };
    case 'ArrowDown':
      return { scroll: 1 };
    default:
      return undefined;
  }
};
