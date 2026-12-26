import { z } from 'zod';

import {
  e2eTestProblems,
  journeyStartWarnings,
  parseE2eSteps,
  readSpaceTests,
  runUnitTests,
  suggestedTests,
  testAccountWarnings,
  unitTestProblems
} from '@plitzi/sdk-authoring';
import { isRecord } from '@plitzi/sdk-shared/helpers';

import { reason, threadId } from './shared/reason';
import { defineTool } from './shared/tool';

import type { ToolContext } from './shared/tool';
import type { E2eTest, Schema, SpaceTests, E2eAccount, UnitTest } from '@plitzi/sdk-shared';

export const testShape = {
  reason,
  threadId,
  action: z
    .enum(['list', 'suggest', 'save', 'remove', 'set', 'run'])
    .describe(
      'list: the tests and how they stand · suggest: those the space lacks · save: add or replace some, by id · remove: delete `ids` · set: the whole list · run: the unit tests, then the e2e'
    ),
  tests: z
    .record(z.string(), z.unknown())
    .optional()
    .describe(
      '`{ unit, e2e, accounts }`: those to save; with set, all — what is left out is removed. `steps` may be words: `click add; expect-text count = 1`'
    ),
  ids: z.array(z.string()).optional().describe('The tests to run (all when none) or remove'),
  tags: z.array(z.string()).optional().describe('With run: only journeys with one of these tags')
};

/** The tests and how they stand against the document: those written wrong, every unit test run. */
const standing = (schema: Schema) => {
  const report = runUnitTests(schema);

  return {
    tests: {
      unit: schema.tests?.unit ?? [],
      e2e: schema.tests?.e2e ?? [],
      ...(schema.tests?.accounts ? { accounts: schema.tests.accounts } : {})
    },
    problems: [...unitTestProblems(schema), ...e2eTestProblems(schema)],
    // A test account's role the space removed since: warned — the journey plays without it.
    warnings: [...testAccountWarnings(schema), ...journeyStartWarnings(schema)],
    unit: { passed: report.passed, failed: report.failed, failing: report.results.filter(result => !result.ok) }
  };
};

/** The tests as given, the steps of those written in words read into steps — or what is wrong with them. */
const stepsRead = (tests: Record<string, unknown> | undefined): { tests: unknown } | { problems: string[] } => {
  if (!Array.isArray(tests?.e2e)) {
    return { tests };
  }

  const problems: string[] = [];
  const e2e = tests.e2e.map((each: unknown, index) => {
    if (!isRecord(each) || typeof each.steps !== 'string') {
      return each;
    }

    const steps = parseE2eSteps(each.steps);
    if ('problem' in steps) {
      problems.push(`tests.e2e[${String(index)}].steps: ${steps.problem}`);
    }

    return { ...each, steps };
  });

  return problems.length > 0 ? { problems } : { tests: { ...tests, e2e } };
};

/** A list with others laid over it: one of the same id in its place, a new one at the end. */
const laidOver = <T extends { id: string }>(kept: readonly T[] = [], given: readonly T[] = []): T[] => [
  ...kept.map(each => given.findLast(({ id }) => id === each.id) ?? each),
  ...given.filter(
    ({ id }, index) => !kept.some(each => each.id === id) && index === given.findLastIndex(each => each.id === id)
  )
];

const without = <T extends { id: string }>(kept: readonly T[] = [], ids: readonly string[]): T[] =>
  kept.filter(({ id }) => !ids.includes(id));

const testsOf = (unit: UnitTest[], e2e: E2eTest[], accounts: E2eAccount[]): SpaceTests => ({
  unit,
  e2e,
  ...(accounts.length > 0 ? { accounts } : {})
});

const store = async (tests: SpaceTests, ctx: ToolContext): Promise<unknown> => {
  if (!ctx.persisters.tests) {
    return { saved: false, problems: ['This connection cannot write the space'] };
  }

  const next: Schema = { ...ctx.space.schema, tests };
  await ctx.persisters.tests(next);

  return { saved: true, ...standing(next) };
};

const whyNothingRan = (kept: readonly { id: string }[], tags: readonly string[]): string =>
  kept.length === 0
    ? "This space keeps no tests: write them with action 'save'."
    : `None of its tests is ${tags.length > 0 ? 'a journey with that tag' : 'named so'}. It keeps: ${kept.map(({ id }) => id).join(', ')}.`;

/**
 * The space's own tests, kept in its document: read, saved whole, or run — the unit tests here, the e2e ones
 * on the draft where the deployment plays them. What a snapshot and a publish hold the space to.
 */
export const test = async (
  input: {
    action: 'list' | 'suggest' | 'save' | 'remove' | 'set' | 'run';
    tests?: Record<string, unknown>;
    ids?: string[];
    tags?: string[];
  },
  ctx: ToolContext
): Promise<unknown> => {
  const { schema } = ctx.space;
  if (input.action === 'list') {
    return standing(schema);
  }

  if (input.action === 'suggest') {
    const suggested = suggestedTests(schema);

    return {
      suggested,
      next:
        suggested.length > 0
          ? 'Add those worth keeping with action `save`, in `tests.e2e`, with what must hold once the visitor is done: a suggestion says only what the document shows'
          : 'Its own tests open its pages, fill its forms and try its doors: nothing to suggest'
    };
  }

  const ids = input.ids ?? [];
  if (input.action === 'remove') {
    const { unit = [], e2e = [], accounts = [] } = schema.tests ?? {};
    const missing = ids.filter(id => ![...unit, ...e2e, ...accounts].some(each => each.id === id));
    if (ids.length === 0 || missing.length > 0) {
      return {
        saved: false,
        problems: ids.length === 0 ? ['ids: those to delete'] : missing.map(id => `no test of the space is "${id}"`)
      };
    }

    return store(testsOf(without(unit, ids), without(e2e, ids), without(accounts, ids)), ctx);
  }

  if (input.action === 'save' || input.action === 'set') {
    const given = stepsRead(input.tests);
    const read = 'problems' in given ? given : readSpaceTests(given.tests);
    if ('problems' in read) {
      return { saved: false, problems: read.problems };
    }

    const { unit, e2e, accounts } = read.tests;
    const kept = schema.tests;

    return input.action === 'set'
      ? store(read.tests, ctx)
      : store(testsOf(laidOver(kept?.unit, unit), laidOver(kept?.e2e, e2e), laidOver(kept?.accounts, accounts)), ctx);
  }

  const kept = [...(schema.tests?.unit ?? []), ...(schema.tests?.e2e ?? [])];
  const unknown = ids.filter(id => !kept.some(each => each.id === id));
  const tags = input.tags ?? [];
  const named = (id: string) => ids.length === 0 || ids.includes(id);
  const chosen = tags.length > 0 ? [] : (schema.tests?.unit ?? []).filter(each => named(each.id));
  const unit = runUnitTests(schema, chosen);
  const e2e = (schema.tests?.e2e ?? []).filter(
    each => named(each.id) && (tags.length === 0 || (each.tags ?? []).some(tag => tags.includes(tag)))
  );
  const played =
    e2e.length === 0
      ? { results: [] }
      : ctx.runE2eTests
        ? await ctx.runE2eTests(e2e.map(each => each.id))
        : { notRun: 'this deployment plays no e2e tests' };

  const none = chosen.length + e2e.length === 0;

  return {
    // An empty run read as a pass: whoever asked for it is told nothing ran, and why.
    ...(none ? { nothingRan: whyNothingRan(kept, tags) } : {}),
    ...(unknown.length > 0 ? { unknown } : {}),
    unit: { passed: unit.passed, failed: unit.failed, failing: unit.results.filter(result => !result.ok) },
    e2e: played
  };
};

export const testTool = defineTool({
  name: 'plitzi_test',
  title: 'Space tests',
  description:
    'The space’s own tests, kept in its document: `unit`, an element resolved for a state; `e2e`, a visitor’s steps on a page. ' +
    'A snapshot and a publish wait for them.',
  inputShape: testShape,
  access: 'write',
  run: (input, ctx) => test(input, ctx)
});
