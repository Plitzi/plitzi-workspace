import { CONTROL } from '@plitzi/sdk-authoring';

import type { E2ePoint, E2eStep, ElementInteraction } from '@plitzi/sdk-shared';

/** What the recorder reads of the space's document: which elements do something when pressed. */
export type RecordedFlat = Partial<
  Record<string, { definition: { interactions?: Record<string, ElementInteraction | undefined> } }>
>;

// The canvas is an iframe: its nodes are not instances of this window's `Element`, so they are told by their node type.
export const isElement = (target: EventTarget | null): target is Element =>
  target !== null && 'nodeType' in target && target.nodeType === Node.ELEMENT_NODE;

/** The element of the space a node is drawn by: the closest one that carries its id. */
export const spaceElementOf = (node: Element): Element | undefined => node.closest('[data-plitzi-el]') ?? undefined;

/**
 * An element of the page as a step names it: its id — and, for one a list draws more than once, which copy (`row:3`,
 * from one).
 */
export const targetOf = (node: Element): string | undefined => {
  const id = node.getAttribute('data-plitzi-el');
  if (!id) {
    return undefined;
  }

  const copies = [...node.ownerDocument.querySelectorAll(`[data-plitzi-el="${CSS.escape(id)}"]`)];

  return copies.length > 1 ? `${id}:${String(copies.indexOf(node) + 1)}` : id;
};

/** Where in an element an event landed, in percent of its box. */
const pointIn = (node: Element, event: Event): E2ePoint | undefined => {
  const box = node.getBoundingClientRect();
  const x: unknown = Reflect.get(event, 'clientX');
  const y: unknown = Reflect.get(event, 'clientY');
  if (typeof x !== 'number' || typeof y !== 'number' || box.width === 0 || box.height === 0) {
    return undefined;
  }

  const percent = (at: number, from: number, size: number): number =>
    Math.min(100, Math.max(0, Math.round(((at - from) / size) * 1000) / 10));

  return { x: percent(x, box.left, box.width), y: percent(y, box.top, box.height) };
};

/** The controls an element draws itself — a plugin's own buttons — apart from those of the elements inside it. */
const ownControls = (node: Element): Element[] =>
  [...node.querySelectorAll(CONTROL)].filter(control => spaceElementOf(control) === node);

/** Whether an element does something when it is pressed: a flow of the space starts on its click. */
const startsOnClick = (flat: RecordedFlat, node: Element): boolean =>
  Object.values(flat[node.getAttribute('data-plitzi-el') ?? '']?.definition.interactions ?? {}).some(
    interaction => interaction?.type === 'trigger' && interaction.action === 'onClick'
  );

/** The closest element around a node, itself included, whose press does something — or the closest one there is. */
const pressedAround = (flat: RecordedFlat, node: Element): Element | undefined => {
  const closest = spaceElementOf(node);
  for (let each = closest; each; each = each.parentElement ? spaceElementOf(each.parentElement) : undefined) {
    if (startsOnClick(flat, each)) {
      return each;
    }
  }

  return closest;
};

// What changes by being given a value is recorded by its change: the click that opened it says nothing more.
const GIVEN =
  'select, option, input[type="range"], input[type="color"], input[type="date"], input[type="time"], input[type="file"]';

/**
 * The step a press is: the button, link or field pressed — never the icon or the words inside it — else the element
 * around that does something when pressed. On a canvas, or in an element that draws several buttons of its own, the
 * point it landed on goes with it: its centre is another. None for a press on nothing of the space's.
 */
export const clickStep = (event: Event, flat: RecordedFlat = {}): E2eStep | undefined => {
  const { target } = event;
  if (!isElement(target)) {
    return undefined;
  }

  const control = target.closest(CONTROL);
  const label = control ? null : target.closest('label');
  // A label hands its press on to its field, whose own click follows this one: that is the step.
  if (target.matches(GIVEN) || (label && Reflect.get(label, 'control') !== null)) {
    return undefined;
  }

  const node = control ? spaceElementOf(control) : pressedAround(flat, target);
  const element = node && targetOf(node);
  if (!node || element === undefined) {
    return undefined;
  }

  const several = control !== null && control !== node && ownControls(node).length > 1;
  const point = target.localName === 'canvas' || several ? pointIn(node, event) : undefined;

  return { kind: 'click', element, ...(point ? { point } : {}) };
};

// A box or a choice changes by the click that is already its step.
const PRESSED_INPUTS = new Set(['checkbox', 'radio', 'button', 'submit', 'reset', 'image']);

/** What a field was given, as a `type` step writes it: a choice by its words, a file by its name, else its value. */
const givenTo = (field: Element): string | undefined => {
  if (field.localName === 'select') {
    return field.querySelector('option:checked')?.textContent.replace(/\s+/g, ' ').trim();
  }

  const value: unknown = Reflect.get(field, 'value');
  if (typeof value !== 'string' || !['input', 'textarea'].includes(field.localName)) {
    return undefined;
  }

  const type = field.getAttribute('type') ?? 'text';
  if (PRESSED_INPUTS.has(type)) {
    return undefined;
  }

  // The browser says a file's path as `C:\fakepath\menu.pdf`: its name is what a test picks one by.
  return type === 'file' ? value.split('\\').at(-1) : value;
};

/** The step a field changed is: what it was given. */
export const changeStep = (event: Event): E2eStep | undefined => {
  if (!isElement(event.target)) {
    return undefined;
  }

  const node = spaceElementOf(event.target);
  const element = node && targetOf(node);
  const text = givenTo(event.target);

  return element === undefined || text === undefined ? undefined : { kind: 'type', element, text };
};

// What an editor of text does with these is its own, and the page's nothing.
const EDITING_KEYS = new Set(['a', 'c', 'v', 'x', 'y', 'z']);

/** Whether Enter in a field does what no press of a button records: a search, a form with no button to send it. */
const entersAlone = (target: EventTarget | null): boolean =>
  isElement(target) &&
  target.localName === 'input' &&
  !target.closest('form')?.querySelector('button:not([type="button"]):not([type="reset"]), input[type="submit"]');

/**
 * The steps a key pressed is, when a page does something with it: Escape, a shortcut — `Meta+k` — or Enter in a field
 * no button sends, what was typed in it first: the browser tells of that only after the key.
 */
export const keySteps = (event: Event): E2eStep[] => {
  const key: unknown = Reflect.get(event, 'key');
  if (typeof key !== 'string') {
    return [];
  }

  if (key === 'Enter' && entersAlone(event.target)) {
    const typed = changeStep(event);

    return typed?.kind === 'type' && typed.text !== '' ? [typed, { kind: 'press', key }] : [];
  }

  if (key === 'Escape') {
    return [{ kind: 'press', key }];
  }

  const held = [
    ['metaKey', 'Meta'],
    ['ctrlKey', 'Control'],
    ['altKey', 'Alt']
  ].flatMap(([field, name]) => (Reflect.get(event, field) === true ? [name] : []));

  return held.length > 0 && key.length === 1 && !EDITING_KEYS.has(key.toLowerCase())
    ? [{ kind: 'press', key: [...held, key.toLowerCase()].join('+') }]
    : [];
};

/**
 * The steps with one more, as a person reads what they did: typing in a field takes the place of the presses that went
 * into it — three, to choose all it held — and of what was typed there just before.
 */
export const withStep = (steps: readonly E2eStep[], step: E2eStep): E2eStep[] => {
  const last = steps.at(-1);
  const typed = steps.at(-2);
  // Told again by the field once Enter was pressed in it (`keySteps`).
  if (
    step.kind === 'type' &&
    last?.kind === 'press' &&
    typed?.kind === 'type' &&
    typed.element === step.element &&
    typed.text === step.text
  ) {
    return [...steps];
  }

  if (step.kind !== 'type') {
    return [...steps, step];
  }

  const before = steps.findLastIndex(
    each => !((each.kind === 'click' || each.kind === 'type') && each.element === step.element)
  );

  return [...steps.slice(0, before + 1), step];
};
