import { describe, expect, it } from 'vitest';

import {
  finishOnto,
  MAX_REPLAY_STEPS,
  pageChangedBy,
  REPLAY_MOMENT_MS,
  REPLAY_STEP_MS,
  REPLAY_TOTAL_MS,
  replayPaceOf,
  replayStepMs,
  replayStepsOf
} from './agentReplay';

import type { Element, Schema } from '@plitzi/sdk-shared';

const el = (id: string, rootId: string, items: string[] = [], attributes: Record<string, unknown> = {}): Element => ({
  id,
  attributes,
  definition: { type: 'container', label: id, rootId, items, styleSelectors: { base: '' } }
});

const schemaOf = (elements: Element[], pages: string[]): Schema =>
  ({ flat: Object.fromEntries(elements.map(each => [each.id, each])), pages }) as unknown as Schema;

const before = schemaOf(
  [el('home', 'home', ['hero']), el('hero', 'home', ['h1']), el('h1', 'home'), el('about', 'about', [])],
  ['home', 'about']
);

// The agent: a call to action in the hero, which it also retitled; a card with its title; a line on another page.
const after = schemaOf(
  [
    el('home', 'home', ['hero', 'card']),
    el('hero', 'home', ['h1', 'cta'], { title: 'Welcome' }),
    el('h1', 'home'),
    el('cta', 'home'),
    el('card', 'home', ['card-title']),
    el('card-title', 'home'),
    el('about', 'about', ['line']),
    el('line', 'about')
  ],
  ['home', 'about']
);

describe('replayStepsOf', () => {
  it('plays what changed on the page open in the order it is drawn, a parent before its children', () => {
    expect(replayStepsOf(before, after, 'home').map(step => step.focus.id)).toEqual([
      'hero',
      'cta',
      'card',
      'card-title'
    ]);
  });

  it('shows no element before its moment, and its parent without it until then', () => {
    const [first, second] = replayStepsOf(before, after, 'home');

    expect(first.schema.flat.hero.attributes).toEqual({ title: 'Welcome' });
    expect(first.schema.flat.hero.definition.items).toEqual(['h1']);
    expect(first.schema.flat.cta).toBeUndefined();
    expect(first.schema.flat.home.definition.items).toEqual(['hero']);
    expect(second.schema.flat.cta).toBeDefined();
    expect(second.schema.flat.card).toBeUndefined();
  });

  it('applies the rest of the change at once: another page has its line from the first moment', () => {
    const [first] = replayStepsOf(before, after, 'home');

    expect(first.schema.flat.line).toBeDefined();
    expect(first.schema.flat.about.definition.items).toEqual(['line']);
  });

  it('ends in the document the agent saved, keeping the canvas’s own element where nothing changed', () => {
    const steps = replayStepsOf(before, after, 'home');
    const last = steps[steps.length - 1].schema;

    expect(JSON.parse(JSON.stringify(last))).toEqual(JSON.parse(JSON.stringify(after)));
    expect(last.flat.h1).toBe(before.flat.h1);
  });

  // The canvas read the space off GraphQL, in its query's order; the change came off the channel, in the document's.
  it('takes an element written in another order for the same one', () => {
    const reordered = (element: Element): Element => ({
      definition: { ...element.definition },
      attributes: element.attributes,
      id: element.id
    });
    const read = schemaOf(Object.values(before.flat).map(reordered), ['home', 'about']);

    expect(replayStepsOf(read, after, 'home').map(step => step.focus.id)).toEqual([
      'hero',
      'cta',
      'card',
      'card-title'
    ]);
  });

  it('plays nothing when nothing on the page open changed, or no page is open', () => {
    expect(replayStepsOf(before, after, 'about').map(step => step.focus.id)).toEqual(['line']);
    expect(replayStepsOf(after, after, 'home')).toEqual([]);
    expect(replayStepsOf(before, after, undefined)).toEqual([]);
  });

  it('brings a large change in a few at a time, never more moments than it has', () => {
    const many = Array.from({ length: 130 }, (_, index) => el(`item-${String(index)}`, 'home'));
    const big = schemaOf(
      [
        el('home', 'home', ['hero', ...many.map(each => each.id)]),
        el('hero', 'home', ['h1']),
        el('h1', 'home'),
        ...many
      ],
      ['home']
    );
    const steps = replayStepsOf(before, big, 'home');

    expect(steps.length).toBeLessThanOrEqual(MAX_REPLAY_STEPS);
    expect(Object.keys(steps[steps.length - 1].schema.flat)).toHaveLength(Object.keys(big.flat).length);
  });
});

describe('replayStepMs', () => {
  it('plays a change in about the same time, however many moments, within its bounds', () => {
    expect(replayStepMs(1)).toBe(REPLAY_STEP_MS.max);
    // A whole page written at once: each piece watched arrive, the whole no longer than the most a change takes.
    expect(replayStepMs(MAX_REPLAY_STEPS)).toBe(Math.round(REPLAY_TOTAL_MS.max / MAX_REPLAY_STEPS));
    expect(replayStepMs(100)).toBe(REPLAY_MOMENT_MS);
    expect(replayStepMs(16)).toBe(150);
  });

  it('gives each moment the pace the person chose, however many there are', () => {
    expect(replayStepMs(1, 400)).toBe(400);
    expect(replayStepMs(MAX_REPLAY_STEPS, 400)).toBe(400);
    expect(replayStepMs(16, 'auto')).toBe(150);
  });
});

describe('replayPaceOf', () => {
  it('reads a pace offered as itself, and anything else kept as auto', () => {
    expect(replayPaceOf(250)).toBe(250);
    expect(replayPaceOf('auto')).toBe('auto');
    expect(replayPaceOf(251)).toBe('auto');
    expect(replayPaceOf('250')).toBe('auto');
    expect(replayPaceOf(undefined)).toBe('auto');
  });
});

describe('finishOnto', () => {
  // The person renamed the hero's heading while the agent's card was still arriving: both are kept.
  it('puts what had yet to arrive on the document as it now is, keeping what someone else changed', () => {
    const [first] = replayStepsOf(before, after, 'home');
    const edited = { ...first.schema, flat: { ...first.schema.flat, h1: el('h1', 'home', [], { content: 'Hi' }) } };
    const done = finishOnto(edited, after, ['cta', 'card', 'card-title']);

    expect(done.flat.h1.attributes).toEqual({ content: 'Hi' });
    expect(done.flat.hero.definition.items).toEqual(['h1', 'cta']);
    expect(done.flat.home.definition.items).toEqual(['hero', 'card']);
    expect(done.flat['card-title']).toBeDefined();
  });

  it('is the document as it is when nothing had yet to arrive', () => {
    expect(finishOnto(before, after, [])).toBe(before);
  });

  // A pending element someone else changed meanwhile was written over with the agent's: their edit was lost.
  it('never writes the agent’s element over one someone else changed since the play showed it', () => {
    const [first] = replayStepsOf(before, after, 'home');
    const theirs = el('card-title', 'home', [], { content: 'Theirs' });
    const edited = { ...first.schema, flat: { ...first.schema.flat, 'card-title': theirs } };

    const done = finishOnto(edited, after, ['cta', 'card', 'card-title'], first.schema.flat);

    expect(done.flat['card-title']).toBe(theirs);
    expect(done.flat.cta).toBeDefined();
  });

  // Someone else reordered the page while the agent's card was arriving: their order stays, the card where the agent put it.
  it('gives a list someone else changed the agent’s new member where the agent put it, keeping their order', () => {
    const [first] = replayStepsOf(before, after, 'home');
    const reordered = {
      ...first.schema.flat.home,
      definition: { ...first.schema.flat.home.definition, items: ['x', 'hero'] }
    };
    const edited = { ...first.schema, flat: { ...first.schema.flat, home: reordered } };

    const done = finishOnto(edited, after, ['cta', 'card', 'card-title'], first.schema.flat);

    expect(done.flat.home.definition.items).toEqual(['x', 'hero', 'card']);
  });
});

describe('pageChangedBy', () => {
  it('is the page other than the one open where the change added or changed an element', () => {
    expect(pageChangedBy(before, after, 'home')).toBe('about');
  });

  it('is none when it changed only the page open, or nothing', () => {
    expect(pageChangedBy(before, after, 'about')).toBe('home');
    expect(pageChangedBy(before, before, 'home')).toBeUndefined();
  });

  it('is none when the page is one the change makes: it cannot be opened before it is there', () => {
    const made = schemaOf([...Object.values(before.flat), el('pricing', 'pricing')], ['home', 'about', 'pricing']);

    expect(pageChangedBy(before, made, 'home')).toBeUndefined();
  });
});
