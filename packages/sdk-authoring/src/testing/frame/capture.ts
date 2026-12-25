import type { PageWindow } from '../e2e';

/**
 * Pointer capture for a pointer a script moves: a browser knows no pointer of its own by that id and refuses
 * (`NotFoundError`), so a slider that captures as it is pressed broke at its first move. What the browser refuses is
 * kept here, and the pointer's events go to who captured it.
 */

/** Who holds the pointer in each window. */
const holders = new WeakMap<Window, { by?: Element }>();

/** The pointer's capture in the window: asked for as a page asks, kept here when the browser has no such pointer. */
export const captureIn = (view: PageWindow): { by?: Element } => {
  const kept = holders.get(view);
  if (kept) {
    return kept;
  }

  const holder: { by?: Element } = {};
  holders.set(view, holder);
  const { prototype } = view.Element;
  const browsers = {
    set: Reflect.get(prototype, 'setPointerCapture'),
    release: Reflect.get(prototype, 'releasePointerCapture'),
    has: Reflect.get(prototype, 'hasPointerCapture')
  };
  Object.assign(prototype, {
    setPointerCapture(this: Element, id: number) {
      try {
        browsers.set.call(this, id);
      } catch {
        holder.by = this;
      }
    },
    releasePointerCapture(this: Element, id: number) {
      if (holder.by === this) {
        delete holder.by;

        return;
      }

      browsers.release.call(this, id);
    },
    hasPointerCapture(this: Element, id: number): boolean {
      return holder.by === this || browsers.has.call(this, id);
    }
  });

  return holder;
};
