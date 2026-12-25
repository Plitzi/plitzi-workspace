import { z } from 'zod';

import {
  e2eTestProblems,
  journeyStartWarnings,
  readSpaceTests,
  runUnitTests,
  suggestedTests,
  testAccountWarnings,
  unitTestProblems
} from '@plitzi/sdk-authoring';

import { reason, threadId } from './shared/reason';
import { defineTool } from './shared/tool';

import type { ToolContext } from './shared/tool';
import type { Schema } from '@plitzi/sdk-shared';

export const testShape = {
  reason,
  threadId,
  action: z
    .enum(['list', 'suggest', 'set', 'run'])
    .describe(
      'list: the tests and how the unit ones stand · suggest: tests the space lacks, whole · set: save them whole · run: the unit tests, then the e2e'
    ),
  tests: z
    .record(z.string(), z.unknown())
    .optional()
    .describe('With set: `{ unit, e2e, accounts }`, every test of the space — what is left out is removed'),
  ids: z.array(z.string()).optional().describe('With run: the tests to run, by id; all when none'),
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

const whyNothingRan = (kept: readonly { id: string }[], tags: readonly string[]): string =>
  kept.length === 0
    ? "This space keeps no tests: write them with action 'set'."
    : `None of its tests is ${tags.length > 0 ? 'a journey with that tag' : 'named so'}. It keeps: ${kept.map(({ id }) => id).join(', ')}.`;

/**
 * The space's own tests, kept in its document: read, saved whole, or run — the unit tests here, the e2e ones
 * on the draft where the deployment plays them. What a snapshot and a publish hold the space to.
 */
export const test = async (
  input: {
    action: 'list' | 'suggest' | 'set' | 'run';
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
          ? 'Add those worth keeping to `tests.e2e` with action `set`, beside the tests there are, with what must hold once the visitor is done: a suggestion says only what the document shows'
          : 'Its own tests open its pages, fill its forms and try its doors: nothing to suggest'
    };
  }

  if (input.action === 'set') {
    const read = readSpaceTests(input.tests);
    if ('problems' in read) {
      return { saved: false, problems: read.problems };
    }

    if (!ctx.persisters.tests) {
      return { saved: false, problems: ['This connection cannot write the space'] };
    }

    const next: Schema = { ...schema, tests: read.tests };
    await ctx.persisters.tests(next);

    return { saved: true, ...standing(next) };
  }

  const ids = input.ids ?? [];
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
    'The space’s own tests, kept in its document: list them and how they stand, suggest what it lacks, save them whole (`unit`: an element ' +
    'resolved for a state; `e2e`: a visitor’s steps on a page), or run them. A snapshot and a publish wait for them.',
  inputShape: testShape,
  access: 'write',
  run: (input, ctx) => test(input, ctx)
});
