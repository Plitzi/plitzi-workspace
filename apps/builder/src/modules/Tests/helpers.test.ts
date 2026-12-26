import { describe, expect, it } from 'vitest';

import {
  asOfNow,
  STEP_KINDS,
  UNIT_KINDS,
  elementNameOf,
  elementOptions,
  emptyOf,
  flowProblemsOf,
  momentsOf,
  problemInWords,
  problemsOfKind,
  moved,
  journeyMatches,
  tagOf,
  tagsOf,
  nextId,
  kindGroups,
  standing,
  testsNeedingLook,
  valueOf,
  valueText,
  withE2eTest,
  withUnitTest
} from './helpers';

import type { E2eStep, SpaceTests, UnitTest } from '@plitzi/sdk-shared';

const shows: UnitTest = { id: 'unit-1', title: 'Shows', element: 'hello', expect: [{ kind: 'visible', value: true }] };

describe('the space’s tests as the builder edits them', () => {
  it('saves the list whole: a test added, replaced under its id, or removed — the other kind untouched', () => {
    const tests: SpaceTests = { unit: [shows], e2e: [{ id: 'e2e-1', title: 'Opens', page: '/', steps: [] }] };
    const hidden = { ...shows, title: 'Hidden', expect: [{ kind: 'visible' as const, value: false }] };

    expect(withUnitTest(tests, hidden, 'unit-1').unit).toEqual([hidden]);
    expect(withUnitTest(tests, { ...shows, id: 'unit-2' }, 'unit-2').unit).toHaveLength(2);
    expect(withUnitTest(tests, undefined, 'unit-1')).toEqual({ unit: [], e2e: tests.e2e });
    expect(withE2eTest(tests, undefined, 'e2e-1')).toEqual({ unit: [shows], e2e: [] });
  });

  it('names a new test with an id the list has not, and starts a row of a kind with its fields', () => {
    expect(nextId('unit', [shows])).toBe('unit-2');
    expect(nextId('unit', [{ id: 'unit-2' }])).toBe('unit-3');
    expect(emptyOf('type', STEP_KINDS.type, 'search')).toEqual({ kind: 'type', element: 'search', text: '' });
    expect(emptyOf('attribute', UNIT_KINDS.attribute, 'x')).toEqual({ kind: 'attribute', name: '', value: true });
  });

  it('reads a value as JSON when it is, and keeps words as words', () => {
    expect([valueOf('3'), valueOf('false'), valueOf('{"a":1}'), valueOf('Hello')]).toEqual([
      3,
      false,
      { a: 1 },
      'Hello'
    ]);
    expect([valueText('Hello'), valueText(3), valueText(undefined)]).toEqual(['Hello', '3', '']);
  });

  it('moves a row up or down, and leaves the list as it was past either end', () => {
    expect(moved(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b']);
    expect(moved(['a', 'b', 'c'], 0, -1)).toEqual(['a', 'b', 'c']);
  });
});

const shown = (element: string): E2eStep => ({ kind: 'expectShown', element });
const click = (element: string): E2eStep => ({ kind: 'click', element });

describe('the kinds a step may be', () => {
  it('are offered apart: what a visitor does, what must hold, what few tests need', () => {
    expect(kindGroups(STEP_KINDS).map(({ group }) => group)).toEqual(['Do', 'Check', 'Advanced']);
    expect(kindGroups(UNIT_KINDS)).toHaveLength(1);
  });

  it('leave a choice unsaid until one is made: a count is exact', () => {
    expect(emptyOf('expectCount', STEP_KINDS.expectCount, 'row')).toEqual({
      kind: 'expectCount',
      element: 'row',
      count: 0
    });
  });
});

describe('an element by what a person calls it', () => {
  const flat = {
    'btn-1': {
      attributes: { content: 'Add to basket' },
      definition: { rootId: 'home', label: 'Button', type: 'button', styleSelectors: { base: '' } }
    }
  };

  it('is the words it shows, and which copy of them, with its id only where the list tells two apart', () => {
    expect(elementNameOf(flat, 'btn-1')).toBe('Add to basket');
    expect(elementNameOf(flat, 'btn-1:2')).toBe('Add to basket (#2)');
    expect(elementNameOf(flat, 'btn-1:last')).toBe('Add to basket (the last)');
    expect(elementOptions(flat)).toEqual([{ value: 'btn-1', label: 'Add to basket · btn-1' }]);
  });
});

describe('how the tests stand, in a line', () => {
  const passed = { state: 'passed', ms: 1, steps: 1 } as const;
  const failed = { state: 'failed', read: 'it is hidden' } as const;

  it('counts what passes, what fails and what was not run — and says it once when they all pass', () => {
    expect(standing([passed, passed, failed, { state: 'idle' }])).toBe('2 pass · 1 fails · 1 not run');
    expect(standing([passed, passed])).toBe('All 2 tests pass');
    expect(standing([{ state: 'idle' }])).toBe('1 not run');
  });

  it('says to play again what went one way or the other before the space changed', () => {
    // Only the page `cart` changed.
    const now = (pages?: readonly string[]) => (pages && !pages.includes('cart') ? 'a' : 'b');
    const elsewhere = { ...failed, space: 'a', pages: ['home'] };
    const states = [asOfNow({ ...passed, space: 'a', pages: ['home', 'cart'] }, now), asOfNow(elsewhere, now), passed];

    expect(states).toEqual([{ state: 'outdated', was: 'passed' }, elsewhere, passed]);
    expect(asOfNow({ ...passed, space: 'a' }, now)).toEqual({ state: 'outdated', was: 'passed' });
    expect(standing(states)).toBe('1 passes · 1 fails · 1 to play again');
  });
});

describe('a flow read as moments', () => {
  it('is each thing done with the checks after it, the page as it opens first when it is checked', () => {
    const moments = momentsOf([shown('empty'), click('add'), shown('count'), shown('summary'), click('clear')]);

    expect(moments.map(moment => [moment.action?.index, moment.checks.map(check => check.index)])).toEqual([
      [undefined, [0]],
      [1, [2, 3]],
      [4, []]
    ]);
  });

  it('starts at the first thing done when nothing is checked before it', () => {
    expect(momentsOf([click('add'), shown('count')]).map(moment => moment.action?.index)).toEqual([0]);
  });
});

describe('a problem of a test, as its author reads it', () => {
  const tests = {
    e2e: [{ id: 'finds-the-way-back', title: 'A wrong address leads back', page: '/', steps: [] }],
    unit: [{ id: 'badge', title: 'The badge counts', element: 'count', expect: [] }]
  };

  it('names the test by its title, and says what is wrong as a sentence', () => {
    expect(problemInWords('e2e test "finds-the-way-back": no page answers /nope', tests)).toEqual({
      test: 'A wrong address leads back',
      said: 'No page answers /nope.'
    });
    expect(problemInWords('unit test "badge", step 2 (visible): no element "count"', tests)).toEqual({
      test: 'The badge counts, step 2',
      said: 'No element "count".'
    });
  });

  it('says a problem it cannot place as it was said', () => {
    expect(problemInWords('the tests could not be read', tests)).toEqual({
      test: '',
      said: 'the tests could not be read'
    });
  });
});

describe('the problems of each kind of test, where each is shown', () => {
  const problems = [
    'e2e test "lost": no page answers /nowhere',
    'unit test "badge": no element "count"',
    'e2e test "lost", step 2 (click): no element "back"',
    'the tests could not be read'
  ];

  it("keeps the flows' for the flows and the element checks' for theirs", () => {
    expect(problemsOfKind(problems, 'unit')).toEqual(['unit test "badge": no element "count"']);
    expect(problemsOfKind(problems, 'e2e')).toHaveLength(2);
  });

  it('names each test that needs a look once', () => {
    expect(testsNeedingLook(problems, 'e2e')).toEqual(['lost']);
    expect(testsNeedingLook(problems, 'unit')).toEqual(['badge']);
  });
});

describe("a flow's problems, placed where each is fixed", () => {
  it('puts a page on where it starts, a width on its device, a step on that step', () => {
    const placed = flowProblemsOf(
      [
        'e2e test "lost": no page of the space answers /nowhere — a path one of its pages has',
        'e2e test "lost": a width of 90 px is no screen\'s — 390, 768 or 1440',
        'e2e test "lost", step 2 (click): no element "back" in the space — name one by its id',
        'e2e test "other": no page of the space answers /x'
      ],
      'lost'
    );

    expect(placed.page).toEqual(['No page of the space answers /nowhere — a path one of its pages has.']);
    expect(placed.device).toEqual(["A width of 90 px is no screen's — 390, 768 or 1440."]);
    expect([...placed.steps.entries()]).toEqual([[1, ['No element "back" in the space — name one by its id.']]]);
    expect(placed.other).toEqual([]);
  });
});

describe('the journeys’ tags', () => {
  it('keeps the journeys of a tag whose title, id, page or tags hold the words searched for', () => {
    const phone = { id: 'sign-in-phone', title: 'The sign-in on a phone', page: '/', tags: ['sign-in'], steps: [] };

    expect(journeyMatches(phone, { query: '' })).toBe(true);
    expect(journeyMatches(phone, { query: ' PHONE ', tag: 'sign-in' })).toBe(true);
    expect(journeyMatches(phone, { query: 'sign-in' })).toBe(true);
    expect(journeyMatches(phone, { query: '', tag: 'account' })).toBe(false);
    expect(journeyMatches(phone, { query: 'basket' })).toBe(false);
  });

  it('makes a tag as typed one spelling, and counts each across the journeys', () => {
    expect(tagOf('  Sign in ')).toBe('sign-in');
    expect(tagOf('-Phone!')).toBe('phone');
    expect(
      tagsOf([
        { id: 'a', title: 'A', page: '/', tags: ['sign-in', 'phone'], steps: [] },
        { id: 'b', title: 'B', page: '/', tags: ['sign-in'], steps: [] },
        { id: 'c', title: 'C', page: '/', steps: [] }
      ])
    ).toEqual([
      { tag: 'sign-in', count: 2 },
      { tag: 'phone', count: 1 }
    ]);
  });
});
