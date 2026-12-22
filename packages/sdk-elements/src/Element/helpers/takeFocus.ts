/** How many frames a refused focus is asked for again: a transition starting over is through in one or two. */
const FRAMES = 5;

/**
 * Focuses an element that has just been shown, asking again on the next frames while the browser refuses it.
 *
 * It refuses in one case that looks like any other: a panel that hides with a transition on `display` and is shown again
 * as that transition ends is still hidden for the browser until its next frame, and `focus()` says nothing — what the
 * person typed went to the page behind. It stops asking as soon as the focus is taken, by this element or by another
 * one: only what holds the element (the panel it is in, the page) gives it up.
 *
 * @returns What stops asking, for an element hidden or gone in the meantime.
 */
const takeFocus = (element: HTMLElement, options?: FocusOptions): (() => void) => {
  const page = element.ownerDocument;
  const view = page.defaultView;
  const before = page.activeElement;
  let frame: number | undefined;

  const ask = (left: number): void => {
    element.focus(options);
    if (page.activeElement === element || left === 0 || !view) {
      return;
    }

    frame = view.requestAnimationFrame(() => {
      const active = page.activeElement;
      if (!active || active === before || active.contains(element)) {
        ask(left - 1);
      }
    });
  };

  ask(FRAMES);

  return () => {
    if (frame !== undefined) {
      view?.cancelAnimationFrame(frame);
    }
  };
};

export default takeFocus;
