import { isRecord } from '@plitzi/sdk-shared/helpers';
import { sameValue } from '@plitzi/sdk-shared/history';

import { addressHolds } from './address';
import { parseRelation, relationElements, relationHolds, sidePx } from './position';
import { bridge, controlOf, NO_BRIDGE, readOf, shownCount, whereNow } from './read';
import { runUnitTest } from '../unit/run';

import type { E2ePage } from './page';
import type { Box } from './position';
import type { StepPlay } from './read';
import type { E2eExpectation, E2eStep, Schema } from '@plitzi/sdk-shared';

/** What must hold of the page, held for its time, and what is said of it when it does not. */

/**
 * Why an element check of the space does not hold for the page as it is now — its element resolved for the page's state
 * and sources, the sources the check names itself laid over them — or nothing when it does.
 */
const checkHeld = async (page: E2ePage, id: string, space: Schema | undefined): Promise<string | undefined> => {
  const check = space?.tests?.unit?.find(each => each.id === id);
  if (!space || !check) {
    return space
      ? `no element check of the space is "${id}"`
      : 'this player was given no document to read the space’s element checks from';
  }

  const [state, sources] = await Promise.all([
    bridge(page, { method: 'state', args: [] }),
    bridge(page, { method: 'sources', args: [] })
  ]);
  if (state === 'none' || sources === 'none') {
    return NO_BRIDGE;
  }

  const live = isRecord(sources.answer) ? sources.answer : {};
  const result = runUnitTest(space, {
    ...check,
    given: {
      state: isRecord(state.answer) ? state.answer : {},
      sources: {
        ...Object.fromEntries(Object.entries(live).filter(([name]) => name !== 'state')),
        ...check.given?.sources
      }
    }
  });

  return result.ok ? undefined : (result.problem ?? result.misses.join('; '));
};

const NOT_THERE = 'it is not on the page';

type ControlExpectation = Extract<
  E2eExpectation,
  { kind: 'expectValue' | 'expectEnabled' | 'expectDisabled' | 'expectChecked' | 'expectUnchecked' }
>;

/** What a control read, when it is not what a visitor should find: what it holds, whether it can be used, is on. */
const controlUnheld = async (page: E2ePage, step: ControlExpectation, ctx: StepPlay): Promise<string | undefined> => {
  const read = await controlOf(page, ctx, step.element);
  if ('problem' in read) {
    return read.problem;
  }

  if ('absent' in read) {
    return NOT_THERE;
  }

  if (step.kind === 'expectValue') {
    if (read.values === null) {
      return read.checked === null
        ? 'it is no field and holds none — a value is what a field holds; the words of an element are its text (expect-text)'
        : 'it is a box, which is on or off — expect-checked, expect-unchecked';
    }

    return read.values.includes(step.value) ? undefined : `it holds "${read.values[0].slice(0, 120)}"`;
  }

  if (step.kind === 'expectEnabled' || step.kind === 'expectDisabled') {
    return read.disabled === (step.kind === 'expectDisabled')
      ? undefined
      : read.disabled
        ? 'it is disabled'
        : 'it can be used';
  }

  if (read.checked === null) {
    return 'it is nothing that is on or off — a box, a choice, a switch or a tab';
  }

  return read.checked === (step.kind === 'expectChecked') ? undefined : read.checked ? 'it is on' : 'it is off';
};

/** What an expectation read, when it does not hold — or nothing when it does. */
const unheld = async (page: E2ePage, step: E2eExpectation, ctx: StepPlay): Promise<string | undefined> => {
  switch (step.kind) {
    case 'expectShown':
    case 'expectHidden': {
      const read = await readOf(page, ctx, step.element);
      if ('problem' in read) {
        return read.problem;
      }

      const wanted = step.kind === 'expectShown';

      return read.shown === wanted ? undefined : read.found ? (read.shown ? 'it is shown' : 'it is hidden') : NOT_THERE;
    }
    case 'expectText': {
      const read = await readOf(page, ctx, step.element);
      if ('problem' in read) {
        return read.problem;
      }

      if (!read.found) {
        return NOT_THERE;
      }

      const holds = step.exact ? read.text === step.text : read.text.includes(step.text);

      return holds ? undefined : `it reads "${read.text.slice(0, 120)}"`;
    }
    case 'expectAttribute': {
      const read = await readOf(page, ctx, step.element, { attribute: step.name });
      if ('problem' in read) {
        return read.problem;
      }

      return read.attribute === step.value
        ? undefined
        : read.found
          ? `it is ${JSON.stringify(read.attribute)}`
          : NOT_THERE;
    }
    case 'expectStyle': {
      const read = await readOf(page, ctx, step.element, { property: step.property });
      if ('problem' in read) {
        return read.problem;
      }

      if (!read.found) {
        return NOT_THERE;
      }

      const holds =
        step.at === undefined
          ? read.style.trim() === step.value.trim()
          : step.at === '>='
            ? Number.parseFloat(read.style) >= Number.parseFloat(step.value)
            : Number.parseFloat(read.style) <= Number.parseFloat(step.value);

      return holds ? undefined : `it is ${read.style || 'nothing'}`;
    }
    case 'expectCount': {
      const count = await shownCount(page, ctx, step.element);
      if (typeof count !== 'number') {
        return count.problem;
      }

      const holds =
        step.at === '>=' ? count >= step.count : step.at === '<=' ? count <= step.count : count === step.count;

      return holds ? undefined : count === 0 ? 'none is shown' : `${String(count)} ${count === 1 ? 'is' : 'are'} shown`;
    }
    case 'expectValue':
    case 'expectEnabled':
    case 'expectDisabled':
    case 'expectChecked':
    case 'expectUnchecked':
      return controlUnheld(page, step, ctx);
    case 'expectPage': {
      const where = await whereNow(page);

      return addressHolds(step.path, where) ? undefined : `the page is ${where}`;
    }
    case 'expectState': {
      const read = await bridge(page, { method: 'state', args: [step.key] });
      if (read === 'none') {
        return NO_BRIDGE;
      }

      return sameValue(read.answer, step.value)
        ? undefined
        : `it is ${read.answer === undefined ? 'nothing' : JSON.stringify(read.answer)}`;
    }
    case 'expectCheck':
      return checkHeld(page, step.check, ctx.space);
    case 'expectPosition': {
      const relation = parseRelation(step.relation);
      if ('problem' in relation) {
        return relation.problem;
      }

      const boxes = new Map<string, Box>();
      for (const element of relationElements(relation)) {
        const read = await readOf(page, ctx, element);
        if (!('problem' in read) && read.shown && read.box) {
          boxes.set(element, read.box);
        }
      }

      const [left, right] = [sidePx(relation.left, id => boxes.get(id)), sidePx(relation.right, id => boxes.get(id))];
      if (typeof left !== 'number' || typeof right !== 'number') {
        const missing = typeof left === 'number' ? (typeof right === 'number' ? '' : right.missing) : left.missing;

        return `${missing} has no box — not on the page, or hidden`;
      }

      return relationHolds(left, relation.at, right)
        ? undefined
        : `${String(Math.round(left * 10) / 10)} ${relation.at} ${String(Math.round(right * 10) / 10)} does not hold`;
    }
  }
};

/** An expectation held for its time: read again until it holds, the time is up or it is stopped — what it read, said. */
export const expectHeld = async (page: E2ePage, step: E2eExpectation, ctx: StepPlay): Promise<string | undefined> => {
  const until = Date.now() + (ctx.expectMs ?? 5000);
  let read = await unheld(page, step, ctx);
  while (read !== undefined && read !== NO_BRIDGE && Date.now() < until && !ctx.signal?.aborted) {
    await page.waitForTimeout(100);
    read = await unheld(page, step, ctx);
  }

  return read;
};

/** Every kind of expectation, held whole by its type: one more is refused until it is here. */
const EXPECTATIONS: Readonly<Record<E2eExpectation['kind'], true>> = {
  expectShown: true,
  expectHidden: true,
  expectText: true,
  expectCount: true,
  expectValue: true,
  expectEnabled: true,
  expectDisabled: true,
  expectChecked: true,
  expectUnchecked: true,
  expectPage: true,
  expectState: true,
  expectAttribute: true,
  expectStyle: true,
  expectPosition: true,
  expectCheck: true
};

/** Whether a step is something that must hold, not something done. */
export const isExpectation = (step: E2eStep): step is E2eExpectation => Object.hasOwn(EXPECTATIONS, step.kind);
