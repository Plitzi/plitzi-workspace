import { writeValue } from './fields';

import type { Point } from './pointer';
import type { PageWindow } from '../e2e';

/**
 * What a browser does by itself as a pressed pointer moves, and an event made by a script does not: a range's thumb
 * follows it, and an element that can be dragged is picked up, carried over others and dropped.
 */
export interface Dragged {
  move: (target: Element, point: Point) => void;
  /** Let go. Whether what was pressed was carried: a drop is no click. */
  drop: (target: Element, point: Point) => boolean;
}

/** The value a range has with its thumb under the pointer, on its own steps. */
const rangeValueAt = (range: HTMLInputElement, x: number): string => {
  const [min, max] = [Number(range.min || 0), Number(range.max || 100)];
  const step = range.step === 'any' ? 0 : Number(range.step || 1);
  const box = range.getBoundingClientRect();
  // The thumb travels the track less its own width, about the input's height.
  const thumb = Math.min(box.height, box.width);
  const along = Math.min(1, Math.max(0, (x - box.left - thumb / 2) / Math.max(1, box.width - thumb)));
  const value = min + along * (max - min);
  const stepped = step > 0 ? min + Math.round((value - min) / step) * step : value;

  return String(Number(Math.min(max, Math.max(min, stepped)).toFixed(10)));
};

const draggedRange = (view: PageWindow, range: HTMLInputElement, from: Point): Dragged => {
  const before = range.value;
  const follow = ({ x }: Point): void => {
    const value = rangeValueAt(range, x);
    if (value !== range.value) {
      writeValue(range, value);
      range.dispatchEvent(new view.InputEvent('input', { bubbles: true }));
    }
  };
  follow(from);

  return {
    move: (_target, point) => follow(point),
    drop: () => {
      if (range.value !== before) {
        range.dispatchEvent(new view.Event('change', { bubbles: true }));
      }

      return false;
    }
  };
};

const draggedItem = (view: PageWindow, item: Element, from: Point): Dragged => {
  const dataTransfer = new view.DataTransfer();
  let carried: boolean | undefined;
  let over: Element | undefined;
  const send = (target: Element, type: string, { x, y }: Point): boolean =>
    target.dispatchEvent(
      new view.DragEvent(type, {
        bubbles: true,
        cancelable: true,
        composed: true,
        clientX: x,
        clientY: y,
        dataTransfer
      })
    );

  return {
    move: (target, point) => {
      carried ??= send(item, 'dragstart', from);
      if (!carried) {
        return;
      }

      if (over !== target) {
        send(target, 'dragenter', point);
        if (over) {
          send(over, 'dragleave', point);
        }

        over = target;
      }

      send(target, 'dragover', point);
    },
    drop: (target, point) => {
      if (carried !== true) {
        return false;
      }

      // Taken only where the page says it may be dropped: it refuses the event's default.
      if (!send(target, 'dragover', point)) {
        send(target, 'drop', point);
      }

      send(item, 'dragend', point);

      return true;
    }
  };
};

/** What the pointer took hold of as it was pressed on `target` — or nothing a browser would move. */
export const takenHold = (view: PageWindow, target: Element, from: Point): Dragged | undefined => {
  if (target instanceof view.HTMLInputElement && target.type === 'range' && !target.disabled) {
    return draggedRange(view, target, from);
  }

  const item = target.closest('[draggable="true"]');

  return item && typeof view.DragEvent === 'function' ? draggedItem(view, item, from) : undefined;
};
