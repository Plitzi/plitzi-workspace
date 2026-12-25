/**
 * An element of the canvas brought into view, so what happens to it is seen — the one a test's step is about, the one
 * an agent's change is arriving at.
 *
 * Not `scrollIntoView`: from inside the canvas' iframe it scrolls the editor around it too, and the panels around the
 * canvas would shift under the person's eyes. Only what scrolls inside the page moves: every scroller the element is in, the
 * nearest first, and then the page — each only when the element is not already well in view in it, and then it is centred.
 */

/** How close to an edge an element may sit and still count as in view, in px. */
const MARGIN = 24;

/** What scrolls around the element inside the page, the nearest first. */
const scrollersOf = (node: Element): Element[] => {
  const view = node.ownerDocument.defaultView;
  const scrollers: Element[] = [];
  for (let at = node.parentElement; at; at = at.parentElement) {
    const overflow = view?.getComputedStyle(at).overflowY ?? '';
    if (
      at !== node.ownerDocument.scrollingElement &&
      /(auto|scroll|overlay)/.test(overflow) &&
      at.scrollHeight > at.clientHeight
    ) {
      scrollers.push(at);
    }
  }

  return scrollers;
};

/** How far to scroll for the box to be in view in its frame: centred — or, for one taller than it, its top in view. */
const distance = (box: { top: number; height: number }, frame: { top: number; height: number }): number => {
  const inView = box.top >= frame.top + MARGIN && box.top + box.height <= frame.top + frame.height - MARGIN;
  if (inView) {
    return 0;
  }

  return box.height > frame.height
    ? box.top - frame.top - MARGIN
    : box.top - frame.top - (frame.height - box.height) / 2;
};

/** An element brought into view in what scrolls around it and in its page, and in nothing outside its frame. */
export const reveal = (node: Element, behavior: ScrollBehavior = 'smooth'): void => {
  const document = node.ownerDocument;
  const box = node.getBoundingClientRect();
  // A smooth scroll has not moved anything yet when the next scroller out is asked: what the inner ones will move the
  // element by is counted here. Each can move only as far as it goes — one a few pixels taller than its box took the
  // whole order, and the page around it never moved.
  let { top } = box;
  const scroll = (scroller: Element, frame: { top: number; height: number }): void => {
    const by = distance({ top, height: box.height }, frame);
    const moved = Math.min(
      Math.max(by, -scroller.scrollTop),
      scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop
    );
    if (moved !== 0) {
      scroller.scrollBy({ top: moved, behavior });
      top -= moved;
    }
  };

  for (const scroller of scrollersOf(node)) {
    scroll(scroller, scroller.getBoundingClientRect());
  }

  const page = document.scrollingElement;
  if (page) {
    scroll(page, { top: 0, height: document.defaultView?.innerHeight ?? page.clientHeight });
  }
};
