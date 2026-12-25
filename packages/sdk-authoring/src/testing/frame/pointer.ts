import { captureIn } from './capture';
import { takenHold } from './dragged';
import { markHovered } from './hoverStyles';

import type { Dragged } from './dragged';
import type { PageWindow } from '../e2e';

/**
 * A visitor's pointer on the page of a frame: moved, pressed and let go with the events a browser sends for one, made by
 * the frame's own window — what a plugin's `instanceof` there reads.
 */

export interface Point {
  x: number;
  y: number;
}

const FOCUSABLE =
  'a[href], area[href], button, input, select, textarea, summary, iframe, [tabindex], [contenteditable=""], [contenteditable="true"]';

/** Whether an element takes the focus: of a kind that does, and not disabled. */
export const takesFocus = (node: Element): boolean =>
  node.matches(FOCUSABLE) && Reflect.get(node, 'disabled') !== true && node.closest('fieldset[disabled]') === null;

const call = (node: Element, method: string, args: unknown[] = []): void => {
  const fn: unknown = Reflect.get(node, method);
  if (typeof fn === 'function') {
    Reflect.apply(fn, node, args);
  }
};

/** The focus taken to what a press lands on: the nearest around it that takes one — or off whatever had it. */
export const focusOn = (target: Element): void => {
  let node: Element | null = target;
  while (node && !takesFocus(node)) {
    node = node.parentElement;
  }

  const { activeElement } = target.ownerDocument;
  if (node) {
    call(node, 'focus', [{ preventScroll: true }]);
  } else if (activeElement && activeElement !== target.ownerDocument.body) {
    call(activeElement, 'blur');
  }
};

/** The element and those around it, the nearest first. */
const chainOf = (node: Element | undefined): Element[] => {
  const chain: Element[] = [];
  for (let at: Element | null = node ?? null; at; at = at.parentElement) {
    chain.push(at);
  }

  return chain;
};

export const createPointer = (view: () => PageWindow) => {
  let at: Point = { x: 0, y: 0 };
  let over: Element | undefined;
  let pressedOn: Element | undefined;
  let held: Dragged | undefined;

  const init = ({ x, y }: Point, more: MouseEventInit = {}): MouseEventInit => ({
    bubbles: true,
    cancelable: true,
    composed: true,
    view: view(),
    clientX: x,
    clientY: y,
    button: 0,
    ...more
  });

  /** One event of the pointer and the mouse's of the same name — whether nothing refused what it does by default. */
  const send = (target: Element, name: string, point: Point, more: MouseEventInit = {}): boolean => {
    const window = view();
    const pointer = new window.PointerEvent(`pointer${name}`, {
      ...init(point, more),
      pointerId: 1,
      pointerType: 'mouse',
      isPrimary: true
    });
    const allowed = target.dispatchEvent(pointer);

    return target.dispatchEvent(new window.MouseEvent(`mouse${name}`, init(point, more))) && allowed;
  };

  /** What it left and what it came over, told as a browser tells it, and `:hover` drawn on what it is over. */
  const enter = (target: Element, point: Point): void => {
    const left = over?.isConnected ? over : undefined;
    if (left === target) {
      return;
    }

    const [from, to] = [chainOf(left), chainOf(target)];
    if (left) {
      send(left, 'out', point, { relatedTarget: target });
      from.filter(node => !to.includes(node)).forEach(node => send(node, 'leave', point, { bubbles: false }));
    }

    send(target, 'over', point, { relatedTarget: left ?? null });
    [...to]
      .reverse()
      .filter(node => !from.includes(node))
      .forEach(node => send(node, 'enter', point, { bubbles: false }));
    over = target;
    markHovered(target.ownerDocument, to);
  };

  const moveTo = (target: Element, point: Point): void => {
    const to = captureIn(view()).by ?? target;
    enter(to, point);
    send(to, 'move', point, pressedOn ? { buttons: 1 } : {});
    at = point;
    held?.move(target, point);
  };

  const down = (target: Element): void => {
    pressedOn = target;
    if (send(target, 'down', at, { buttons: 1, detail: 1 })) {
      focusOn(target);
      held = takenHold(view(), target, at);
    }
  };

  const up = (target: Element): void => {
    const capture = captureIn(view());
    const to = capture.by ?? target;
    delete capture.by;
    const carried = held?.drop(target, at) ?? false;
    held = undefined;
    // What was carried and dropped tells a drop alone: no browser lets go of the mouse there, nor clicks.
    if (!carried) {
      send(to, 'up', at, { detail: 1 });
      if (pressedOn === to && to.isConnected) {
        to.dispatchEvent(new (view().MouseEvent)('click', init(at, { detail: 1 })));
      }
    }

    pressedOn = undefined;
  };

  return {
    at: (): Point => at,
    moveTo,
    down,
    up,
    click: (target: Element, point: Point): void => {
      moveTo(target, point);
      down(target);
      up(target);
    }
  };
};
