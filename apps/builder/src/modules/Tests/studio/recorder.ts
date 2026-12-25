import { changeStep, clickStep, isElement, keySteps, spaceElementOf } from './stepOfEvent';
import { checksOfChange, checksOfElement, seePage } from './whatChanged';

import type { RecordedFlat } from './stepOfEvent';
import type { PageSeen } from './whatChanged';
import type { E2eExpectation, E2eStep } from '@plitzi/sdk-shared';

export type RecorderOptions = {
  /** Where the page is, as a visitor's address bar would say it. */
  address: () => string;
  flat: () => RecordedFlat;
  onStep: (step: E2eStep) => void;
  /** What changed on the page since the last step, as the checks it is worth — said again as the page goes on changing. */
  onChange: (checks: E2eExpectation[]) => void;
};

export type Recorder = {
  /** Reads the page again: what tells of a change the page itself does not — its address. */
  look: () => void;
  stop: () => void;
};

/**
 * What a person does on a page, as the steps of a test: each press and each field filled as it is done, and what each
 * of them changed. The page is read as the press goes down and again whenever it changes, never on a timer.
 */
export const recordOn = (document: Document, { address, flat, onStep, onChange }: RecorderOptions): Recorder => {
  const view = document.defaultView ?? window;
  let before: PageSeen | undefined;
  let frame = 0;
  let said = '';
  const typed: string[] = [];
  // The page as each field was entered: typing changes it long before the field tells of it.
  const entered = new WeakMap<Element, PageSeen>();
  const see = (): PageSeen => seePage(document, address());
  const say = (): void => {
    frame = 0;
    const checks = before ? checksOfChange(before, see(), typed) : [];
    const now = JSON.stringify(checks);
    if (now !== said) {
      said = now;
      onChange(checks);
    }
  };
  const look = (): void => {
    if (before && frame === 0) {
      frame = view.requestAnimationFrame(say);
    }
  };
  const did = (step: E2eStep, was: PageSeen): void => {
    before = was;
    said = '';
    // A letter or two is in any sentence.
    if (step.kind === 'type' && step.text.length > 2) {
      typed.push(step.text);
    }

    onStep(step);
    look();
  };

  const onClick = (event: Event): void => {
    const step = clickStep(event, flat());
    if (step) {
      did(step, see());
    }
  };
  const onFocus = (event: Event): void => {
    if (isElement(event.target)) {
      entered.set(event.target, see());
    }
  };
  const onFilled = (event: Event): void => {
    const step = changeStep(event);
    if (step && isElement(event.target)) {
      did(step, entered.get(event.target) ?? see());
    }
  };
  const onKey = (event: Event): void => keySteps(event).forEach(step => did(step, see()));

  const listeners = [
    ['click', onClick],
    ['focusin', onFocus],
    ['change', onFilled],
    ['keydown', onKey],
    // What fades in is shown once it has: its last change was made before.
    ['transitionend', look],
    ['animationend', look]
  ] as const;
  listeners.forEach(([name, listener]) => document.addEventListener(name, listener, true));
  const changes = new MutationObserver(look);
  changes.observe(document, { childList: true, subtree: true, attributes: true, characterData: true });

  return {
    look,
    stop: () => {
      view.cancelAnimationFrame(frame);
      changes.disconnect();
      listeners.forEach(([name, listener]) => document.removeEventListener(name, listener, true));
    }
  };
};

const PICKING = `
  * { cursor: crosshair !important; }
  [data-plitzi-el]:hover:not(:has([data-plitzi-el]:hover)) { outline: 2px solid #10b981 !important; outline-offset: 2px; }
`;

/**
 * An element picked by pressing it, answered with what may be checked of it: the press is read and goes no further, so
 * the page stays as it was. Told as the pointer goes down, which a button that cannot be used tells too.
 */
export const pickOn = (document: Document, onPick: (checks: E2eExpectation[]) => void): (() => void) => {
  const style = document.createElement('style');
  style.textContent = PICKING;
  document.head.append(style);
  const held = (event: Event): void => {
    event.preventDefault();
    event.stopPropagation();
  };
  const onDown = (event: Event): void => {
    held(event);
    const node = isElement(event.target) ? spaceElementOf(event.target) : undefined;
    if (node) {
      onPick(checksOfElement(node));
    }
  };
  const presses = ['mousedown', 'mouseup', 'click'];
  document.addEventListener('pointerdown', onDown, true);
  presses.forEach(name => document.addEventListener(name, held, true));

  return () => {
    style.remove();
    document.removeEventListener('pointerdown', onDown, true);
    presses.forEach(name => document.removeEventListener(name, held, true));
  };
};
