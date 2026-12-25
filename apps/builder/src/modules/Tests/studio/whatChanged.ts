import { CONTROL, readElement } from '@plitzi/sdk-authoring';

import { spaceElementOf, targetOf } from './stepOfEvent';

import type { E2eExpectation } from '@plitzi/sdk-shared';

/**
 * What a page shows, read before something is done on it and after, and the checks what changed is worth: a new page,
 * a list one longer, words that changed, a button that woke up. Proposed as a test is recorded, so a test checks what
 * its steps did and not only that they could be done.
 */

/** The words a check holds: more is a paragraph, which any edit of the text breaks. */
const WORDS = 80;

/** The most checks proposed at once: a choice, not a list to read. */
const MOST = 4;

type Seen = { id: string; shown: boolean; top?: string; text: string; heading: boolean } & (
  { control: false } | { control: true; disabled: boolean; checked: boolean | null }
);

export type PageSeen = { path: string; elements: Map<string, Seen>; counts: Map<string, number> };

const cut = (text: string): string => text.slice(0, WORDS).trim();

/** The control an element is, or draws itself — never one of an element inside it. */
const ownControl = (node: Element): Element | undefined =>
  node.matches(CONTROL) ? node : [...node.querySelectorAll(CONTROL)].find(each => spaceElementOf(each) === node);

/** Every element of the space a page draws, as a visitor finds it, and where the page is. */
export const seePage = (document: Document, address: string): PageSeen => {
  const elements = new Map<string, Seen>();
  const counts = new Map<string, number>();
  for (const node of document.querySelectorAll('[data-plitzi-el]')) {
    const id = node.getAttribute('data-plitzi-el');
    const target = targetOf(node);
    if (!id || target === undefined) {
      continue;
    }

    const read = readElement(node);
    const around = node.parentElement ? spaceElementOf(node.parentElement) : undefined;
    const top = around && targetOf(around);
    const control = ownControl(node);
    // What an element holding others says is theirs: words are read of the innermost.
    const leaf = node.querySelector('[data-plitzi-el]') === null;
    elements.set(target, {
      id,
      shown: read.shown,
      ...(top === undefined ? {} : { top }),
      text: leaf ? read.text : '',
      heading: node.localName === 'h1',
      ...(control
        ? { control: true, disabled: readElement(control).disabled, checked: readElement(control).checked }
        : { control: false })
    });
    if (read.shown) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }

  return { path: address.replace(/[?#].*$/, ''), elements, counts };
};

const shows = (element: string, text: string): E2eExpectation =>
  text ? { kind: 'expectText', element, text: cut(text) } : { kind: 'expectShown', element };

/**
 * The checks what changed on a page is worth, the one that says most first. On a page just come to, its address, its
 * heading, and what it says back of what was `typed`: "Thanks, Ana!".
 */
export const checksOfChange = (before: PageSeen, after: PageSeen, typed: readonly string[] = []): E2eExpectation[] => {
  const now = [...after.elements];
  if (after.path !== before.path) {
    const heading = now.find(([, seen]) => seen.heading && seen.shown);

    const saidBack = now.filter(
      ([, { shown, heading: titled, text }]) => shown && !titled && typed.some(words => cut(text).includes(words))
    );
    const checks: E2eExpectation[] = [
      { kind: 'expectPage', path: after.path },
      ...(heading ? [shows(heading[0], heading[1].text)] : []),
      ...saidBack.map(([target, seen]) => shows(target, seen.text))
    ];

    return checks.slice(0, MOST);
  }

  const wasShown = (target: string): boolean => before.elements.get(target)?.shown === true;
  const isShown = (target: string): boolean => after.elements.get(target)?.shown === true;
  const repeated = (id: string): boolean => (before.counts.get(id) ?? 0) > 1 || (after.counts.get(id) ?? 0) > 1;
  // The outermost of what came or went says it for what is inside.
  const newlyShown = ([target, seen]: [string, Seen]): boolean => seen.shown && !wasShown(target);
  const newlyGone = ([target, seen]: [string, Seen]): boolean => seen.shown && !isShown(target);

  const counted = [...new Set([...before.counts.keys(), ...after.counts.keys()])]
    .filter(id => repeated(id) && before.counts.get(id) !== after.counts.get(id))
    .map((id): E2eExpectation => ({ kind: 'expectCount', element: id, count: after.counts.get(id) ?? 0 }));
  const appeared = now
    .filter(each => newlyShown(each) && !repeated(each[1].id))
    .filter(([, { top }]) => top === undefined || wasShown(top) || !isShown(top))
    .map(([target, seen]) => shows(target, seen.text));
  const reworded = now
    .filter(([target, { shown, text }]) => {
      const was = before.elements.get(target);

      return shown && text !== '' && was?.shown === true && was.text !== text;
    })
    .map(([target, seen]) => shows(target, seen.text));
  const used = now.flatMap(([element, seen]): E2eExpectation[] => {
    const was = before.elements.get(element);
    if (!seen.control || !seen.shown || !was?.control || !was.shown) {
      return [];
    }

    return [
      ...(was.disabled === seen.disabled
        ? []
        : [{ kind: seen.disabled ? ('expectDisabled' as const) : ('expectEnabled' as const), element }]),
      ...(seen.checked === null || was.checked === seen.checked
        ? []
        : [{ kind: seen.checked ? ('expectChecked' as const) : ('expectUnchecked' as const), element }])
    ];
  });
  const gone = [...before.elements]
    .filter(each => newlyGone(each) && !repeated(each[1].id))
    .filter(([, { top }]) => top === undefined || isShown(top) || !wasShown(top))
    .map(([element]): E2eExpectation => ({ kind: 'expectHidden', element }));

  return [...counted, ...appeared, ...reworded, ...used, ...gone].slice(0, MOST);
};

/** What may be checked of one element, as it stands: its words first, then what else a visitor finds of it. */
export const checksOfElement = (node: Element): E2eExpectation[] => {
  const element = targetOf(node);
  const id = node.getAttribute('data-plitzi-el');
  if (element === undefined || !id) {
    return [];
  }

  const { text } = readElement(node);
  const control = ownControl(node);
  const { values, disabled, checked } = control
    ? readElement(control)
    : { values: null, disabled: false, checked: null };
  const copies = [...node.ownerDocument.querySelectorAll(`[data-plitzi-el="${CSS.escape(id)}"]`)];

  return [
    ...(values && checked === null ? [{ kind: 'expectValue' as const, element, value: values.at(-1) ?? '' }] : []),
    ...(checked === null
      ? []
      : [{ kind: checked ? ('expectChecked' as const) : ('expectUnchecked' as const), element }]),
    ...(text ? [{ kind: 'expectText' as const, element, text: cut(text) }] : []),
    { kind: 'expectShown', element },
    ...(copies.length > 1
      ? [{ kind: 'expectCount' as const, element: id, count: copies.filter(each => readElement(each).shown).length }]
      : []),
    ...(control ? [{ kind: disabled ? ('expectDisabled' as const) : ('expectEnabled' as const), element }] : [])
  ];
};
