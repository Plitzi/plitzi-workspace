import type { E2eAccount, E2eAction, E2eExpectation, E2ePoint, E2eTarget, E2eTest } from '@plitzi/sdk-shared';

/**
 * E2e tests as code: `e2e.test({ page, steps: [e2e.click('add'), e2e.expectText('count', '1')] })` — the same records the
 * builder writes as it records a visitor, kept in the document's `tests.e2e`.
 */
export const e2e = {
  test: (test: E2eTest): E2eTest => test,
  /** Somebody a journey plays as, signed in (`as`): declared in `tests.accounts` alone — no account of the platform's. */
  account: (account: E2eAccount): E2eAccount => account,
  /** On its centre, or on a point of its box in percent from its top left — `e2e.click('map', { x: 30, y: 60 })`. */
  click: (element: E2eTarget, point?: E2ePoint): E2eAction => ({ kind: 'click', element, ...(point ? { point } : {}) }),
  hover: (element: E2eTarget, point?: E2ePoint): E2eAction => ({ kind: 'hover', element, ...(point ? { point } : {}) }),
  type: (element: E2eTarget, text: string): E2eAction => ({ kind: 'type', element, text }),
  press: (key: string): E2eAction => ({ kind: 'press', key }),
  /** Brought into view — or, given `dx`/`dy`, its own content scrolled by so many pixels. */
  scroll: (element: E2eTarget, { dx, dy }: { dx?: number; dy?: number } = {}): E2eAction => ({
    kind: 'scroll',
    element,
    // How far is its own content's, `dx` said whenever it moves — as the words `scroll <el> <dx> [dy]` read.
    ...(dx === undefined && dy === undefined ? {} : { dx: dx ?? 0 }),
    ...(dy === undefined ? {} : { dy })
  }),
  drag: (element: E2eTarget, dx: number, dy: number): E2eAction => ({ kind: 'drag', element, dx, dy }),
  waitFor: (element: E2eTarget, ms?: number): E2eAction => ({ kind: 'waitFor', element, ...(ms ? { ms } : {}) }),
  goto: (path: string): E2eAction => ({ kind: 'goto', path }),
  back: (): E2eAction => ({ kind: 'back' }),
  reload: (): E2eAction => ({ kind: 'reload' }),
  setState: (key: string, value: unknown): E2eAction => ({ kind: 'setState', key, value }),
  setSource: (path: string, value: unknown): E2eAction => ({ kind: 'setSource', path, value }),
  tick: (ms: number): E2eAction => ({ kind: 'tick', ms }),
  expectShown: (element: E2eTarget): E2eExpectation => ({ kind: 'expectShown', element }),
  expectHidden: (element: E2eTarget): E2eExpectation => ({ kind: 'expectHidden', element }),
  expectText: (element: E2eTarget, text: string, { exact = false }: { exact?: boolean } = {}): E2eExpectation => ({
    kind: 'expectText',
    element,
    text,
    ...(exact ? { exact } : {})
  }),
  /** How many a visitor sees, exactly — or, with `at`, at least or at most so many. */
  expectCount: (element: E2eTarget, count: number, at?: '>=' | '<='): E2eExpectation => ({
    kind: 'expectCount',
    element,
    count,
    ...(at ? { at } : {})
  }),
  /** What a field holds: its text, or the option chosen, by its value or as it reads. */
  expectValue: (element: E2eTarget, value: string): E2eExpectation => ({ kind: 'expectValue', element, value }),
  expectEnabled: (element: E2eTarget): E2eExpectation => ({ kind: 'expectEnabled', element }),
  expectDisabled: (element: E2eTarget): E2eExpectation => ({ kind: 'expectDisabled', element }),
  expectChecked: (element: E2eTarget): E2eExpectation => ({ kind: 'expectChecked', element }),
  expectUnchecked: (element: E2eTarget): E2eExpectation => ({ kind: 'expectUnchecked', element }),
  /** Where the page is: `/thanks`, `/r/:slug` for any, `/search?q=tea` for that parameter among others. */
  expectPage: (path: string): E2eExpectation => ({ kind: 'expectPage', path }),
  expectState: (key: string, value: unknown): E2eExpectation => ({ kind: 'expectState', key, value }),
  expectAttribute: (element: E2eTarget, name: string, value: string): E2eExpectation => ({
    kind: 'expectAttribute',
    element,
    name,
    value
  }),
  expectStyle: (element: E2eTarget, property: string, value: string, at?: '>=' | '<='): E2eExpectation => ({
    kind: 'expectStyle',
    element,
    property,
    value,
    ...(at ? { at } : {})
  }),
  expectPosition: (relation: string): E2eExpectation => ({ kind: 'expectPosition', relation }),
  expectCheck: (check: string): E2eExpectation => ({ kind: 'expectCheck', check })
};
