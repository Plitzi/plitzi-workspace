import { SKETCH_FIDELITIES } from '@plitzi/sdk-shared/sketch';

import type { SketchFidelity } from '@plitzi/sdk-shared/sketch';

/** The `buttons` bit of each `button`: main, middle, secondary. */
const BUTTON_BITS: Readonly<Record<number, number>> = { 0: 1, 1: 4, 2: 2 };

/**
 * Follows a press until it ends, whatever ends it: let go, cancelled (the browser taking it for its own drag, a touch
 * turned into a scroll), the window losing the focus, or a move with the button no longer held — a release the page
 * never heard, outside the window or over a frame. `onEnd` is called once — with the release, when it was one: where
 * the pointer was let go, which a move drawn a frame later may not have reached yet.
 */
export const followPointer = (
  start: { pointerId: number; button: number },
  onMove: (move: PointerEvent) => void,
  onEnd: (release?: PointerEvent) => void
): void => {
  const bit = BUTTON_BITS[start.button] ?? 1;
  let ended = false;
  const end = (release?: PointerEvent) => {
    if (ended) {
      return;
    }

    ended = true;
    window.removeEventListener('pointermove', handleMove);
    window.removeEventListener('pointerup', handleUp);
    window.removeEventListener('pointercancel', handleUp);
    window.removeEventListener('blur', handleBlur);
    window.removeEventListener('dragstart', handleDragStart, true);
    onEnd(release);
  };
  function handleMove(move: PointerEvent) {
    if (move.pointerId !== start.pointerId) {
      return;
    }

    if ((move.buttons & bit) === 0) {
      end();

      return;
    }

    onMove(move);
  }
  function handleUp(up: PointerEvent) {
    if (up.pointerId === start.pointerId) {
      end(up.type === 'pointerup' ? up : undefined);
    }
  }
  function handleBlur() {
    end();
  }
  // The browser's own drag of a picture or a link would take the press away, and never let it go.
  function handleDragStart(e: DragEvent) {
    e.preventDefault();
  }
  window.addEventListener('pointermove', handleMove);
  window.addEventListener('pointerup', handleUp);
  window.addEventListener('pointercancel', handleUp);
  window.addEventListener('blur', handleBlur);
  window.addEventListener('dragstart', handleDragStart, true);
};

/** Keeps a press on something drawn over a page — an offer, a button — from starting a drag of the page under it. */
export const keepFromPage = (e: { stopPropagation: () => void }): void => e.stopPropagation();

/**
 * What marks the sketch's own controls drawn over it — floating tools, an editor, an offer: a press there is theirs,
 * never the hand's, a tool's or what is drawn behind them.
 */
export const SKETCH_UI = { 'data-sketch-ui': '' } as const;

/** Whether a press landed on one of the sketch's own controls drawn over it. */
export const isOnSketchUi = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest('[data-sketch-ui]') !== null;

/** What marks a page's ground with how it is drawn, read by what is dragged over it. */
export const pageFidelityMark = (fidelity: SketchFidelity | undefined) => ({ 'data-fidelity': fidelity ?? 'design' });

/**
 * How the page under a point is drawn — a design or a wireframe — or nothing when no page is there: the sketch's
 * ground, where what is let go is loose.
 */
export const fidelityUnder = (doc: Document, x: number, y: number): SketchFidelity | undefined => {
  for (const element of doc.elementsFromPoint(x, y)) {
    const said = element.closest('[data-fidelity]')?.getAttribute('data-fidelity');
    const fidelity = SKETCH_FIDELITIES.find(each => each === said);
    if (fidelity) {
      return fidelity;
    }
  }

  return undefined;
};
