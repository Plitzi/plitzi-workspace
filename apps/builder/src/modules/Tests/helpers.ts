import { isExpectation } from '@plitzi/sdk-authoring';
import { elementNameIn } from '@plitzi/sdk-shared/schema';

import type { FlowState } from './studio/TestStudioContext';
import type { E2eStep, E2eTest, Element, SpaceTests, UnitExpectation, UnitTest } from '@plitzi/sdk-shared';
import type { StatusTone } from '@pmodules/App/components/StatusBadge';

/**
 * The space's tests as the builder edits them: two kinds kept apart — unit tests, one element resolved with
 * no browser, and e2e tests, a visitor's steps on a page — each edited as a list of rows whose fields its kind says.
 */

/**
 * What a field of a row holds: words, a number, any value (JSON when it reads as JSON), an element of the space, one
 * of its element checks, or one of a few choices — the first when it says none.
 */
export type FieldKind = 'text' | 'number' | 'value' | 'element' | 'check' | 'choice';

export type FieldSpec = {
  name: string;
  label: string;
  kind: FieldKind;
  /** What a `choice` offers: `''` is kept as nothing said. */
  options?: readonly { value: string; label: string }[];
};

/** Where a list of kinds offers one: what a visitor does, what must hold of the page, and what few tests need. */
export type KindGroup = 'Do' | 'Check' | 'Advanced';

export type KindSpec = { label: string; group?: KindGroup; fields: FieldSpec[] };

/** What must hold of a unit test's element, by kind. */
export const UNIT_KINDS: Record<UnitExpectation['kind'], KindSpec> = {
  visible: { label: 'Shows', fields: [{ name: 'value', label: 'Shown (true / false)', kind: 'value' }] },
  attribute: {
    label: 'Attribute is',
    fields: [
      { name: 'name', label: 'Attribute', kind: 'text' },
      { name: 'value', label: 'Value', kind: 'value' }
    ]
  },
  style: {
    label: 'Style is',
    fields: [
      { name: 'property', label: 'CSS property', kind: 'text' },
      { name: 'value', label: 'Value', kind: 'text' }
    ]
  },
  variant: {
    label: 'Variant is',
    fields: [
      { name: 'className', label: 'Class', kind: 'text' },
      { name: 'value', label: 'Variant (empty: its base)', kind: 'text' }
    ]
  },
  state: {
    label: 'State key is',
    fields: [
      { name: 'key', label: 'Key', kind: 'text' },
      { name: 'value', label: 'Value', kind: 'value' }
    ]
  }
};

const element = (label = 'Element'): FieldSpec => ({ name: 'element', label, kind: 'element' });

const AT: FieldSpec = {
  name: 'at',
  label: 'How',
  kind: 'choice',
  options: [
    { value: '', label: 'Exactly' },
    { value: '>=', label: 'At least' },
    { value: '<=', label: 'At most' }
  ]
};

/** A step of an e2e test — something done, or something that must hold — by kind. */
export const STEP_KINDS: Record<E2eStep['kind'], KindSpec> = {
  click: { label: 'Click', group: 'Do', fields: [element()] },
  type: {
    label: 'Fill a field',
    group: 'Do',
    fields: [element('Field'), { name: 'text', label: 'With', kind: 'text' }]
  },
  goto: {
    label: 'Open a page',
    group: 'Do',
    fields: [{ name: 'path', label: 'Page address (/pricing)', kind: 'text' }]
  },
  back: { label: 'Go back', group: 'Do', fields: [] },
  reload: { label: 'Reload the page', group: 'Do', fields: [] },
  press: { label: 'Press a key', group: 'Do', fields: [{ name: 'key', label: 'Key (Enter, Meta+k)', kind: 'text' }] },
  hover: { label: 'Point at', group: 'Do', fields: [element()] },
  scroll: {
    label: 'Scroll',
    group: 'Do',
    fields: [
      element(),
      { name: 'dx', label: 'Scroll across (px). With 0 in both, scroll to it', kind: 'number' },
      { name: 'dy', label: 'Scroll down (px)', kind: 'number' }
    ]
  },
  drag: {
    label: 'Drag',
    group: 'Do',
    fields: [
      element(),
      { name: 'dx', label: 'Across (px)', kind: 'number' },
      { name: 'dy', label: 'Down (px)', kind: 'number' }
    ]
  },
  expectPage: {
    label: 'The page is',
    group: 'Check',
    fields: [{ name: 'path', label: 'Page address (/thanks, /r/:slug)', kind: 'text' }]
  },
  expectShown: { label: 'It is shown', group: 'Check', fields: [element()] },
  expectHidden: { label: 'It is hidden', group: 'Check', fields: [element()] },
  expectText: {
    label: 'It says',
    group: 'Check',
    fields: [element(), { name: 'text', label: 'Text', kind: 'text' }]
  },
  expectCount: {
    label: 'How many there are',
    group: 'Check',
    fields: [element(), AT, { name: 'count', label: 'How many', kind: 'number' }]
  },
  expectValue: {
    label: 'A field holds',
    group: 'Check',
    fields: [element('Field'), { name: 'value', label: 'Value', kind: 'text' }]
  },
  expectEnabled: { label: 'It can be used', group: 'Check', fields: [element()] },
  expectDisabled: { label: 'It cannot be used', group: 'Check', fields: [element()] },
  expectChecked: { label: 'It is on', group: 'Check', fields: [element()] },
  expectUnchecked: { label: 'It is off', group: 'Check', fields: [element()] },
  waitFor: { label: 'Wait until it is shown', group: 'Advanced', fields: [element()] },
  tick: { label: 'Let time pass', group: 'Advanced', fields: [{ name: 'ms', label: 'Milliseconds', kind: 'number' }] },
  setState: {
    label: 'Set a state value',
    group: 'Advanced',
    fields: [
      { name: 'key', label: 'Key', kind: 'text' },
      { name: 'value', label: 'Value', kind: 'value' }
    ]
  },
  setSource: {
    label: 'Set data',
    group: 'Advanced',
    fields: [
      { name: 'path', label: 'Path (apiContainer_feed.items)', kind: 'text' },
      { name: 'value', label: 'Value', kind: 'value' }
    ]
  },
  expectState: {
    label: 'Check a state value',
    group: 'Advanced',
    fields: [
      { name: 'key', label: 'Key', kind: 'text' },
      { name: 'value', label: 'Value', kind: 'value' }
    ]
  },
  expectAttribute: {
    label: 'Check an attribute',
    group: 'Advanced',
    fields: [
      element(),
      { name: 'name', label: 'Attribute', kind: 'text' },
      { name: 'value', label: 'Value', kind: 'text' }
    ]
  },
  expectStyle: {
    label: 'Check a style',
    group: 'Advanced',
    fields: [
      element(),
      { name: 'property', label: 'CSS property', kind: 'text' },
      AT,
      { name: 'value', label: 'Value', kind: 'text' }
    ]
  },
  expectPosition: {
    label: 'Check where it sits',
    group: 'Advanced',
    fields: [{ name: 'relation', label: 'Relation (a.bottom + 8 <= b.top)', kind: 'text' }]
  },
  expectCheck: {
    label: 'Run an element check',
    group: 'Advanced',
    fields: [{ name: 'check', label: 'Element check', kind: 'check' }]
  }
};

/** The kinds of a list by where it offers them, in order — one unnamed group for a list that says none. */
export const kindGroups = (kinds: Record<string, KindSpec>): { group?: KindGroup; kinds: [string, KindSpec][] }[] => {
  const groups = new Map<KindGroup | undefined, [string, KindSpec][]>();
  for (const [kind, spec] of Object.entries(kinds)) {
    groups.set(spec.group, [...(groups.get(spec.group) ?? []), [kind, spec]]);
  }

  return [...groups].map(([group, list]) => ({ ...(group ? { group } : {}), kinds: list }));
};

/** A step's kind as a select names it — any string — to what it takes, or none for one no step is. */
const STEP_KIND_SPECS = new Map<string, KindSpec>(Object.entries(STEP_KINDS));

export const stepKindOf = (kind: string): KindSpec | undefined => STEP_KIND_SPECS.get(kind);

/** The devices a test is played at, as the builder offers them. */
export const DEVICES = [
  { width: 390, name: 'Phone', icon: 'fas fa-mobile-alt' },
  { width: 768, name: 'Tablet', icon: 'fas fa-tablet-alt' },
  { width: 1440, name: 'Desktop', icon: 'fas fa-desktop' }
] as const;

/** The device a width is, by its name: `Phone`. */
export const deviceNameOf = (width = 1440): string => (width <= 480 ? 'Phone' : width <= 1024 ? 'Tablet' : 'Desktop');

/** What the player read, as a sentence of its own: `It reads "0"`. */
export const capitalized = (said: string): string => `${said.charAt(0).toUpperCase()}${said.slice(1)}`;

/** How a test stands against the space as it is `now`: what a play said of it as it was before is no longer known. */
export const asOfNow = (state: FlowState, now: string): FlowState =>
  (state.state === 'passed' || state.state === 'failed') && state.space !== undefined && state.space !== now
    ? { state: 'outdated', was: state.state }
    : state;

/** What is known of a test played before the space changed. */
export const outdatedText = (was: 'passed' | 'failed'): string =>
  `It ${was} before the space changed. Play it again to see how it goes now.`;

/** How a test stands, as its badge says it. */
export const statusOf = (state: FlowState, steps: number): { tone: StatusTone; label: string } => {
  switch (state.state) {
    case 'idle':
      return { tone: 'neutral', label: 'Not run' };
    case 'queued':
      return { tone: 'caution', label: 'Waiting' };
    case 'playing':
      return { tone: 'info', label: `Playing ${String(state.played)}/${String(steps)}` };
    case 'passed':
      return { tone: 'success', label: 'Passes' };
    case 'failed':
      return { tone: 'danger', label: 'Fails' };
    case 'outdated':
      return { tone: 'caution', label: 'Changed since' };
    case 'stopped':
      return { tone: 'neutral', label: 'Stopped' };
    case 'server':
      return { tone: 'caution', label: 'Needs the server' };
  }
};

/** How the tests stand, in a line: `7 pass · 1 fails · 1 not run`. */
export const standing = (states: readonly FlowState[]): string => {
  const count = (kind: FlowState['state']): number => states.filter(each => each.state === kind).length;
  const [passed, failed] = [count('passed'), count('failed')];
  const outdated = count('outdated');
  const rest = states.length - passed - failed - outdated;
  if (states.length > 0 && passed === states.length) {
    return passed === 1 ? 'The test passes' : `All ${String(passed)} tests pass`;
  }

  return [
    ...(passed > 0 ? [`${String(passed)} ${passed === 1 ? 'passes' : 'pass'}`] : []),
    ...(failed > 0 ? [`${String(failed)} ${failed === 1 ? 'fails' : 'fail'}`] : []),
    ...(outdated > 0 ? [`${String(outdated)} to play again`] : []),
    ...(rest > 0 ? [`${String(rest)} not run`] : [])
  ].join(' · ');
};

/** An id no test of the list has: `<prefix>-1`, `<prefix>-2`… */
export const nextId = (prefix: string, taken: readonly { id: string }[]): string => {
  const ids = new Set(taken.map(test => test.id));
  let index = taken.length + 1;
  while (ids.has(`${prefix}-${String(index)}`)) {
    index += 1;
  }

  return `${prefix}-${String(index)}`;
};

export const newUnitTest = (element: string, taken: readonly UnitTest[]): UnitTest => ({
  id: nextId('unit', taken),
  title: '',
  element,
  given: { state: {} },
  expect: [{ kind: 'visible', value: true }]
});

export const newE2eTest = (page: string, taken: readonly E2eTest[]): E2eTest => ({
  id: nextId('e2e', taken),
  title: '',
  page,
  width: 1440,
  steps: []
});

/**
 * A row of a kind, its fields as the kind starts them: an element field the element given, an element check's the
 * check given, the rest empty.
 */
export const emptyOf = (kind: string, spec: KindSpec, elementId: string, checkId = ''): Row => ({
  kind,
  ...Object.fromEntries(
    // A choice starts as nothing said: its first option.
    spec.fields
      .filter(field => field.kind !== 'choice')
      .map(field => [
        field.name,
        field.kind === 'element'
          ? elementId
          : field.kind === 'check'
            ? checkId
            : field.kind === 'number'
              ? 0
              : field.kind === 'value'
                ? true
                : ''
      ])
  )
});

/** What a value field shows: words as they are, anything else as JSON. */
export const valueText = (value: unknown): string =>
  typeof value === 'string' ? value : value === undefined ? '' : JSON.stringify(value);

/** What a value field holds: what it reads as JSON — a number, true, a list — or else its words. */
export const valueOf = (text: string): unknown => {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
};

/** A list with the test of `id` replaced — added when none is — or, given none, removed. */
const replaced = <T extends { id: string }>(list: readonly T[], test: T | undefined, id: string): T[] => {
  if (test === undefined) {
    return list.filter(each => each.id !== id);
  }

  return list.some(each => each.id === id) ? list.map(each => (each.id === id ? test : each)) : [...list, test];
};

/** A tag as typed, made one: lower case, spaces as `-`, nothing but letters, digits, `-` and `_` — `Sign in` is `sign-in`. */
export const tagOf = (text: string): string =>
  text
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9_-]/g, '')
    .replace(/^[-_]+/, '')
    .slice(0, 32);

/** Every tag the journeys carry, with how many carry it — the most used first, then by name. */
export const tagsOf = (journeys: readonly E2eTest[]): { tag: string; count: number }[] => {
  const counts = new Map<string, number>();
  for (const tag of journeys.flatMap(journey => journey.tags ?? [])) {
    counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }

  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
};

/** What the list of journeys is narrowed to: words searched for, and a tag. */
export type JourneyFilter = { query: string; tag?: string };

/** Whether a journey is one the filter keeps: it carries the tag, and the words are in its title, id, page or a tag. */
export const journeyMatches = (journey: E2eTest, { query, tag }: JourneyFilter): boolean => {
  if (tag && !journey.tags?.includes(tag)) {
    return false;
  }

  const words = query.trim().toLowerCase();

  return (
    !words ||
    [journey.title, journey.id, journey.page, ...(journey.tags ?? [])].some(each => each.toLowerCase().includes(words))
  );
};

/** The tests with one unit test saved under `id`, or removed: what is saved whole. */
export const withUnitTest = (tests: SpaceTests, test: UnitTest | undefined, id: string): SpaceTests => ({
  ...tests,
  unit: replaced(tests.unit ?? [], test, id)
});

/** The tests with one e2e test saved under `id`, or removed: what is saved whole. */
export const withE2eTest = (tests: SpaceTests, test: E2eTest | undefined, id: string): SpaceTests => ({
  ...tests,
  e2e: replaced(tests.e2e ?? [], test, id)
});

/** What the builder reads of the space's elements to call each by its name. */
export type NamedElements = Partial<Record<string, Pick<Element, 'attributes' | 'definition'>>>;

/** The elements a field may name, as the builder lists them: what a person calls each, and its id where that differs. */
export const elementOptions = (flat: NamedElements) =>
  Object.keys(flat)
    .map(id => {
      const name = elementNameIn(flat, id);

      return { value: id, label: name === id ? id : `${name} · ${id}` };
    })
    .sort((a, b) => a.label.localeCompare(b.label));

/**
 * What a person calls the element a step names — its label, or the words it shows — and which copy, for one a list
 * draws more than once.
 */
export const elementNameOf = (flat: NamedElements, target: string): string => {
  const match = /^(.+?)(?::(\d+|last))?$/.exec(target);
  const name = elementNameIn(flat, match?.[1] ?? target);
  const copy: string | undefined = match?.[2];

  return copy === undefined ? name : `${name} (${copy === 'last' ? 'the last' : `#${copy}`})`;
};

/** A row as the builder edits it: a kind and the fields it took. */
export type Row = { kind: string } & Record<string, unknown>;

/**
 * A row as a unit test's expectation. Its fields are held by the server's reader (`readSpaceTests`) as it saves — a
 * field missing refuses the save, saying which — so the record is sent as the row reads.
 */
export const expectationOf = (row: Row): UnitExpectation => row as unknown as UnitExpectation;

/** A row as an e2e test's step, held by the server's reader as it saves (see `expectationOf`). */
export const stepOf = (row: Row): E2eStep => row as unknown as E2eStep;

/** A list with the row at `index` moved by `by` places, or the list as it was past either end. */
export const moved = <T>(list: readonly T[], index: number, by: number): T[] => {
  const to = index + by;
  if (to < 0 || to >= list.length) {
    return [...list];
  }

  const next = [...list];
  const [row] = next.splice(index, 1);
  next.splice(to, 0, row);

  return next;
};

/** A step of a flow, where it sits in it. */
export type PlacedStep = { step: E2eStep; index: number };

/** One moment of a flow: something done — none for the page as it opens — and what must hold once it is. */
export type FlowMoment = { action?: PlacedStep; checks: PlacedStep[] };

/**
 * A flow read as a person reads it: moments, each a thing done and the checks after it — "when this, then that". The
 * checks before anything is done are the page as it opens; a flow that checks nothing there does not start with one.
 */
export const momentsOf = (steps: readonly E2eStep[]): FlowMoment[] => {
  const moments: FlowMoment[] = [{ checks: [] }];
  steps.forEach((step, index) => {
    const placed = { step, index };
    if (isExpectation(step)) {
      moments[moments.length - 1].checks.push(placed);
    } else {
      moments.push({ action: placed, checks: [] });
    }
  });

  return moments[0].checks.length === 0 ? moments.slice(1) : moments;
};

/** A problem the server said of a test, taken apart: which kind of test, its id, the step if one, what is wrong. */
const parseProblem = (problem: string) => {
  const match = /^(e2e|unit) test "([^"]+)"(?:, step (\d+) \((\w+)\))?: (.*)$/.exec(problem);
  if (!match) {
    return undefined;
  }

  const [, kind, id, step, , said] = match;

  // A sentence, as it is read beside others: capitalised, and closed.
  const sentence = said.charAt(0).toUpperCase() + said.slice(1);

  return { kind, id, step, said: /[.!?]$/.test(sentence) ? sentence : `${sentence}.` };
};

/**
 * A problem the server said of a test, as the person reads it: the test by the title they gave it — not its id — and
 * what is wrong with it, a sentence.
 */
export const problemInWords = (problem: string, tests: SpaceTests): { test: string; said: string } => {
  const parsed = parseProblem(problem);
  if (!parsed) {
    return { test: '', said: problem };
  }

  const list: readonly { id: string; title: string }[] = (parsed.kind === 'e2e' ? tests.e2e : tests.unit) ?? [];
  const title = list.find(each => each.id === parsed.id)?.title || parsed.id;

  return { test: parsed.step ? `${title}, step ${parsed.step}` : title, said: parsed.said };
};

/** What the server said is wrong with one test — of a kind, by its id — each a sentence; none when it said nothing. */
export const problemsOfTest = (problems: readonly string[], kind: 'e2e' | 'unit', id: string): string[] =>
  problems.flatMap(problem => {
    const parsed = parseProblem(problem);
    if (!parsed || parsed.kind !== kind || parsed.id !== id) {
      return [];
    }

    return [parsed.step ? `Step ${parsed.step}: ${parsed.said}` : parsed.said];
  });

/** The problems the server said of one kind of test — the flows', or the element checks' — each as it said it. */
export const problemsOfKind = (problems: readonly string[], kind: 'e2e' | 'unit'): string[] =>
  problems.filter(problem => parseProblem(problem)?.kind === kind);

/** The tests of a kind that need a look, by id, each once and in the order the server named them. */
export const testsNeedingLook = (problems: readonly string[], kind: 'e2e' | 'unit'): string[] => [
  ...new Set(
    problems.flatMap(problem => {
      const parsed = parseProblem(problem);

      return parsed?.kind === kind ? [parsed.id] : [];
    })
  )
];

/** What is wrong with one flow, by where it is fixed: where it starts, its device, a step, or the flow as a whole. */
export type FlowProblems = { page: string[]; device: string[]; steps: Map<number, string[]>; other: string[] };

/**
 * A flow's problems placed where they are fixed — the field or the step a person changes — so each is said beside it
 * rather than in a list apart.
 */
export const flowProblemsOf = (problems: readonly string[], id: string): FlowProblems => {
  const placed: FlowProblems = { page: [], device: [], steps: new Map(), other: [] };
  for (const problem of problems) {
    const parsed = parseProblem(problem);
    if (parsed?.kind !== 'e2e' || parsed.id !== id) {
      continue;
    }

    if (parsed.step) {
      const index = Number(parsed.step) - 1;
      placed.steps.set(index, [...(placed.steps.get(index) ?? []), parsed.said]);
    } else if (/no page of the space answers/i.test(parsed.said)) {
      placed.page.push(parsed.said);
    } else if (/a width of/i.test(parsed.said)) {
      placed.device.push(parsed.said);
    } else {
      placed.other.push(parsed.said);
    }
  }

  return placed;
};
