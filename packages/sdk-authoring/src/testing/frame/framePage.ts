import { optionValue, tellChanged, untypable, writeValue } from './fields';
import { pressKey } from './keys';
import { createPointer, focusOn } from './pointer';
import { reveal } from './reveal';

import type { Point } from './pointer';
import type { E2eElement, E2eLocator, E2ePage, PageWindow } from '../e2e';

/**
 * The page of a frame as the page an e2e test is played on: the elements in it pressed, typed in and read by the page
 * around it, with no browser driver. The builder plays its canvas with it, and the server its test page, so a journey
 * is played one way wherever it is.
 *
 * A press waits as Playwright's does, and says why it could not happen in the words of Playwright's own log: the runner
 * reads a failure the same way whichever page played it.
 */

/** What only who draws the frame knows: how it goes to a page and back, its size, its clock, what it asks the server. */
export type FrameDriver = Pick<
  E2ePage,
  'address' | 'goto' | 'goBack' | 'reload' | 'on' | 'off' | 'route' | 'clock' | 'setViewportSize' | 'emulateMedia'
> & {
  /** The window drawn in the frame now; none while it has no page this one may read. */
  view: () => PageWindow | undefined;
};

const POLL_MS = 50;

/** What an element holds still for before it is pressed: one frame of a browser. */
const STILL_MS = 16;

export const wait = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

/** The first element a selector finds in the frame, once it is there. */
export const waitForSelectorIn = async (
  view: FrameDriver['view'],
  selector: string,
  timeout = 30_000
): Promise<Element> => {
  const until = Date.now() + timeout;
  for (;;) {
    const found = view()?.document.querySelector(selector);
    if (found) {
      return found;
    }

    if (Date.now() >= until) {
      throw new Error(`page.waitForSelector: Timeout ${String(timeout)}ms exceeded waiting for ${selector}`);
    }

    await wait(POLL_MS);
  }
};

/** An element as Playwright's log names one: its tag, and the mark of the space's element it is. */
const named = (node: Element): string => {
  const id = node.closest('[data-plitzi-el]')?.getAttribute('data-plitzi-el');

  return `<${node.localName}${id ? ` data-plitzi-el="${id}"` : ''}>`;
};

/** Where in the element a press lands: its centre, or `position` — px from its box's top left, as Playwright takes it. */
const pointOn = (node: Element, position?: Point): Point => {
  const box = node.getBoundingClientRect();

  return position
    ? { x: box.left + position.x, y: box.top + position.y }
    : { x: box.left + box.width / 2, y: box.top + box.height / 2 };
};

/** Why a press cannot reach the element now, as Playwright's log says it — or nothing, when it can. */
const blocked = (node: Element, position?: Point): string | undefined => {
  if (!node.isConnected) {
    return 'element is not attached to the DOM';
  }

  const box = node.getBoundingClientRect();
  if (box.width === 0 || box.height === 0) {
    return 'element is not visible';
  }

  // In view before it is judged, as a visitor would find it — what fades in as it is scrolled to is not shown until
  // then — and within the page alone, what is around the frame left still.
  reveal(node, 'instant');
  if (!node.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
    return 'element is not visible';
  }

  if (Reflect.get(node, 'disabled') === true || node.closest('fieldset[disabled]') !== null) {
    return 'element is not enabled';
  }

  const { x, y } = pointOn(node, position);
  const hit = node.ownerDocument.elementFromPoint(x, y);
  if (hit && hit !== node && !node.contains(hit)) {
    return `${named(hit)} intercepts pointer events`;
  }

  return undefined;
};

/** Whether the element stands where it stood a moment ago. */
const heldStill = async (node: Element): Promise<boolean> => {
  const before = node.getBoundingClientRect();
  await wait(STILL_MS);
  const after = node.getBoundingClientRect();

  return before.left === after.left && before.top === after.top;
};

/** What a pointer at a point of the element reaches: what is drawn there inside it, as an icon of a button. */
const reached = (node: Element, { x, y }: Point): Element => {
  const hit = node.ownerDocument.elementFromPoint(x, y);

  return hit && node.contains(hit) ? hit : node;
};

/** The page a frame draws, as `runE2eTest` and `playE2eStep` take one: everything but what `driver` alone knows. */
export const createFramePage = (driver: FrameDriver): E2ePage => {
  const { view: drawn, ...own } = driver;
  const view = (): PageWindow => {
    const window = drawn();
    if (!window) {
      throw new Error('the frame shows no page of the space');
    }

    return window;
  };
  const doc = (): Document => view().document;
  const pointer = createPointer(view);

  /** Waits for the element to take a press, then makes it — or throws what it waited on, as Playwright does. */
  const pressed = async (
    action: string,
    pick: () => Element | undefined,
    { timeout, position, force = false }: { timeout: number; position?: Point; force?: boolean },
    press: (node: Element) => void
  ): Promise<void> => {
    const until = Date.now() + timeout;
    let why = 'waiting for the element';
    for (;;) {
      const node = pick();
      const reason = node ? blocked(node, position) : 'waiting for the element';
      const still = node === undefined || reason !== undefined || force || (await heldStill(node));
      if (node && reason === undefined && still) {
        press(node);

        return;
      }

      why = reason ?? 'element is not stable';
      if (Date.now() >= until) {
        throw new Error(`locator.${action}: Timeout ${String(timeout)}ms exceeded.\n  - ${why}`);
      }

      await wait(POLL_MS);
    }
  };

  const element = (pick: () => Element | undefined): E2eElement => ({
    count: () => Promise.resolve(pick() ? 1 : 0),
    click: options =>
      pressed('click', pick, options, node => {
        const point = pointOn(node, options.position);
        pointer.click(reached(node, point), point);
      }),
    hover: options =>
      pressed('hover', pick, options, node => {
        const point = pointOn(node, options.position);
        pointer.moveTo(reached(node, point), point);
      }),
    fill: (text, options) =>
      pressed('fill', pick, options, node => {
        const refused = untypable(node);
        if (refused !== undefined) {
          throw new Error(`locator.fill: Error: ${refused}`);
        }

        focusOn(node);
        if (!writeValue(node, text)) {
          throw new Error('locator.fill: Error: Element is not an <input>, <textarea> or <select> element');
        }

        tellChanged(view(), node);
      }),
    selectOption: (wanted, options) =>
      pressed('selectOption', pick, options, node => {
        const value = node.localName === 'select' ? optionValue(node, wanted) : undefined;
        if (value === undefined) {
          throw new Error(
            node.localName === 'select'
              ? `locator.selectOption: Error: no option of the select is "${wanted}"`
              : 'locator.selectOption: Error: Element is not a <select> element'
          );
        }

        writeValue(node, value);
        tellChanged(view(), node);
      }),
    evaluate: async <R, A>(fn: (node: Element, arg: A) => R, arg: A): Promise<R> => {
      const node = pick();
      if (!node) {
        throw new Error('locator.evaluate: the element is not on the page');
      }

      return Promise.resolve(fn(node, arg));
    },
    boundingBox: () => {
      const node = pick();
      if (!node) {
        return Promise.resolve(null);
      }

      const box = node.getBoundingClientRect();

      return Promise.resolve(
        box.width === 0 && box.height === 0 ? null : { x: box.left, y: box.top, width: box.width, height: box.height }
      );
    }
  });

  const locator = (selector: string): E2eLocator => {
    const all = (): Element[] => [...doc().querySelectorAll(selector)];

    return {
      ...element(() => all().at(0)),
      count: () => Promise.resolve(all().length),
      first: () => element(() => all().at(0)),
      last: () => element(() => all().at(-1)),
      nth: (index: number) => element(() => all().at(index))
    };
  };

  const at = ({ x, y }: Point): Element => doc().elementFromPoint(x, y) ?? doc().body;

  return {
    ...own,
    waitForTimeout: wait,
    waitForSelector: (selector, { timeout } = {}) => waitForSelectorIn(drawn, selector, timeout),
    locator,
    evaluate: async <R, A>(fn: (arg: A, view?: PageWindow) => R | Promise<R>, arg: A): Promise<R> => fn(arg, view()),
    keyboard: {
      press: key => {
        pressKey(view(), key);

        return Promise.resolve();
      }
    },
    mouse: {
      move: async (x, y, { steps = 1 } = {}) => {
        const from = pointer.at();
        for (let step = 1; step <= steps; step += 1) {
          const point = { x: from.x + ((x - from.x) * step) / steps, y: from.y + ((y - from.y) * step) / steps };
          pointer.moveTo(at(point), point);
          await wait(0);
        }
      },
      down: () => {
        pointer.down(at(pointer.at()));

        return Promise.resolve();
      },
      up: () => {
        pointer.up(at(pointer.at()));

        return Promise.resolve();
      },
      wheel: (dx, dy) => {
        const target = at(pointer.at());
        const window = view();
        const allowed = target.dispatchEvent(
          new window.WheelEvent('wheel', { bubbles: true, cancelable: true, deltaX: dx, deltaY: dy })
        );
        if (allowed) {
          let scroller: Element | null = target;
          while (
            scroller &&
            scroller.scrollHeight <= scroller.clientHeight &&
            scroller.scrollWidth <= scroller.clientWidth
          ) {
            scroller = scroller.parentElement;
          }

          if (scroller && scroller !== doc().documentElement) {
            scroller.scrollBy(dx, dy);
          } else {
            window.scrollBy(dx, dy);
          }
        }

        return Promise.resolve();
      }
    }
  };
};
