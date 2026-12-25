import chalk from 'chalk';

import {
  authorSpace,
  e2eResultText,
  e2eTestSource,
  e2eTestProblems,
  runE2eTest,
  runUnitTests,
  suggestedTests,
  unitReportText,
  unitTestProblems
} from '@plitzi/sdk-authoring';

import { projectHere } from './existingProject';
import { loadProjectSpace } from './projectSpace';
import { launchBrowser, openProjectPage, VIEW_HEIGHT } from '../../browser';
import { originHere } from '../../copies/copyServer';
import { unanswered } from '../shared/terminal';

import type { ExistingProject } from './existingProject';
import type { E2eResult, SuggestedTest, UnitReport } from '@plitzi/sdk-authoring';
import type { E2eTest, Schema, SpaceTests, UnitTest } from '@plitzi/sdk-shared';

export interface SpaceTestOptions {
  /** The unit tests alone: no browser, no server. */
  unit?: boolean;
  /** The e2e tests alone. */
  e2e?: boolean;
  /** Only the journeys that carry one of these tags, comma-separated — no unit test, which has none. */
  tag?: string;
  /** The tests the space lacks, written — none run. */
  suggest?: boolean;
  /** Where the project is served, when not by its own server. */
  url?: string;
  json?: boolean;
}

/** How the project's tests went: those written wrong, the unit tests' report, each e2e test played. */
export interface SpaceTestsPlayed {
  ok: boolean;
  /** Tests written so they cannot be read, and ids asked for that no test has: said first, and nothing run. */
  problems: string[];
  /** How many tests the space has, of both kinds — none is a project with nothing to run. */
  count: number;
  unit?: UnitReport;
  e2e: E2eResult[];
}

/** The tests a run takes: those named by id, else all — of the kind asked, or both. */
const chosen = <T extends { id: string }>(tests: readonly T[], ids: readonly string[], wanted: boolean): T[] =>
  wanted ? tests.filter(test => ids.length === 0 || ids.includes(test.id)) : [];

/**
 * The tests a run takes, and the names asked for that none answers: by id, by kind, and by `--tag` — the journeys that
 * carry one of its tags, and no unit test, which has none.
 */
export const testsChosen = (
  tests: SpaceTests | undefined,
  ids: readonly string[],
  options: Pick<SpaceTestOptions, 'unit' | 'e2e' | 'tag'>
): { unit: UnitTest[]; e2e: E2eTest[]; unknown: string[] } => {
  const tags = (options.tag ?? '')
    .split(',')
    .map(tag => tag.trim())
    .filter(Boolean);
  const both = options.unit !== true && options.e2e !== true;
  const unit = chosen(tests?.unit ?? [], ids, tags.length === 0 && (both || options.unit === true));
  const e2e = chosen(tests?.e2e ?? [], ids, both || options.e2e === true).filter(
    test => tags.length === 0 || (test.tags ?? []).some(tag => tags.includes(tag))
  );

  return {
    unit,
    e2e,
    unknown: [
      ...ids
        .filter(id => ![...unit, ...e2e].some(test => test.id === id))
        .map(id =>
          tags.length > 0 && (tests?.e2e ?? []).some(test => test.id === id)
            ? `the journey "${id}" carries none of the tags asked: ${tags.join(', ')}`
            : `no test of the space is "${id}"`
        ),
      ...tags
        .filter(tag => !(tests?.e2e ?? []).some(test => test.tags?.includes(tag)))
        .map(tag => `no journey of the space is tagged "${tag}"`)
    ]
  };
};

/**
 * Each e2e test played in a page of its own, at its width, against the project's server — the element checks it holds
 * read from the space as authored.
 */
const runE2e = async (
  root: string,
  origin: string,
  space: Schema,
  tests: readonly E2eTest[]
): Promise<E2eResult[] | { problem: string }> => {
  const browser = await launchBrowser(root);
  if ('problem' in browser) {
    return browser;
  }

  try {
    const results: E2eResult[] = [];
    for (const test of tests) {
      const page = await openProjectPage(browser, origin, {
        width: test.width ?? 1440,
        height: VIEW_HEIGHT,
        reducedMotion: true,
        ...(test.scheme ? { scheme: test.scheme } : {})
      });
      try {
        results.push(await runE2eTest(page, test, { origin, space }));
      } finally {
        await page.close();
      }
    }

    return results;
  } finally {
    await browser.close();
  }
};

/** The project's space as it authors — the document its tests are kept in and read against — or why it does not. */
export const authoredSpace = async (project: ExistingProject): Promise<{ schema: Schema } | { problem: string }> => {
  const loaded = await loadProjectSpace(project.root);
  if ('problem' in loaded) {
    return { problem: `The space does not author, so its tests cannot run: ${loaded.problem}` };
  }

  try {
    return { schema: authorSpace(loaded.space, loaded.authoring).schema };
  } catch (error) {
    return {
      problem: `The space does not author, so its tests cannot run: ${error instanceof Error ? error.message : String(error)}`
    };
  }
};

/**
 * The project's own tests, as the space's document keeps them — written in its spec, authored with it: those
 * written wrong said first and nothing run; then the unit tests, no browser; then the e2e tests, each a page of the
 * project's server played as a visitor. What the snapshot and the publish would hold. Answers how it went, or why it
 * could not be asked: `plitzi test` says it, `plitzi verify` counts it as one of its checks.
 */
export const playSpaceTests = async (
  project: ExistingProject,
  ids: readonly string[],
  options: Omit<SpaceTestOptions, 'json' | 'suggest'>
): Promise<SpaceTestsPlayed | { problem: string }> => {
  const authored = await authoredSpace(project);
  if ('problem' in authored) {
    return authored;
  }

  const { schema } = authored;

  const { unit, e2e, unknown } = testsChosen(schema.tests, ids, options);
  const problems = [
    ...unknown,
    ...unitTestProblems(schema, unit),
    // A journey may hold any element check of the space, run here or not.
    ...e2eTestProblems(schema, e2e, schema.tests?.unit ?? [])
  ];
  const count = unit.length + e2e.length;
  if (problems.length > 0 || count === 0) {
    return { ok: problems.length === 0, problems, count, e2e: [] };
  }

  const unitReport = runUnitTests(schema, unit);
  if (e2e.length === 0) {
    return { ok: unitReport.failed === 0, problems, count, unit: unitReport, e2e: [] };
  }

  const where = await originHere(
    project.root,
    project.plitzi?.kind === 'project' ? project.plitzi : undefined,
    options.url
  );
  if ('problem' in where) {
    return { problem: `${where.problem} — the e2e tests open its pages (plitzi test --unit runs the rest)` };
  }

  const played = await runE2e(project.root, where.origin, schema, e2e).finally(() => where.stop?.());
  if ('problem' in played) {
    return played;
  }

  return {
    ok: unitReport.failed === 0 && played.every(result => result.ok),
    problems,
    count,
    unit: unitReport,
    e2e: played
  };
};

/** How the tests went, as a person reads it: those written wrong; else each kind with what each test did. */
export const spaceTestsText = (played: SpaceTestsPlayed): string[] => {
  if (played.problems.length > 0) {
    return played.problems.map(line => `✗ ${line}`);
  }

  if (played.count === 0) {
    return ['✗ the space has no tests — write them in its spec: tests: { unit: [unit.test(…)], e2e: [e2e.test(…)] }'];
  }

  return [
    ...(played.unit && played.unit.results.length > 0 ? ['Unit tests', ...unitReportText(played.unit)] : []),
    ...(played.e2e.length > 0
      ? [
          'E2E tests',
          ...played.e2e.flatMap(e2eResultText),
          `${String(played.e2e.filter(result => result.ok).length)} passed, ${String(played.e2e.filter(result => !result.ok).length)} failed`
        ]
      : [])
  ];
};

/** The tests a space lacks, as `--suggest` says them: why each, and its source, to go in the spec. */
export const suggestedTestsText = (suggested: readonly SuggestedTest[]): string[] =>
  suggested.length === 0
    ? ["✓ the space's own tests open its pages, fill its forms and try its doors: nothing to suggest"]
    : [
        ...suggested.flatMap(({ test, why }) => [test.title, `  ${why}`, `  ${e2eTestSource(test)}`]),
        "Write those worth keeping in the spec's tests.e2e, with what must hold once the visitor is done: a suggestion says only what the document shows"
      ];

/** `plitzi test --suggest`: what the space's document shows it should be tested for, and is not. */
const suggestTests = async (project: ExistingProject, json: boolean): Promise<void> => {
  const authored = await authoredSpace(project);
  if ('problem' in authored) {
    unanswered(authored.problem);

    return;
  }

  const suggested = suggestedTests(authored.schema);
  console.log(json ? JSON.stringify({ suggested }) : suggestedTestsText(suggested).join('\n'));
};

/** `plitzi test [id…]`: the project's own tests, said; a failure — or a test written wrong — exits 1. */
export const spaceTest = async (ids: string[], options: SpaceTestOptions): Promise<void> => {
  const project = await projectHere('whose tests to run');
  if (!project) {
    return;
  }

  if (options.suggest) {
    await suggestTests(project, options.json === true);

    return;
  }

  const played = await playSpaceTests(project, ids, options);
  if ('problem' in played) {
    unanswered(played.problem);

    return;
  }

  const failed = !played.ok || played.count === 0;
  if (options.json) {
    console.log(
      JSON.stringify(
        played.problems.length > 0 || played.count === 0
          ? { ok: false, problems: played.problems.length > 0 ? played.problems : spaceTestsText(played) }
          : { ok: played.ok, unit: played.unit, e2e: played.e2e }
      )
    );
  } else {
    const lines = spaceTestsText(played).map(line =>
      line === 'Unit tests' || line === 'E2E tests' ? chalk.bold(line) : line
    );
    (failed ? console.error : console.log)(
      failed && played.problems.length > 0 ? chalk.red(lines.join('\n')) : lines.join('\n')
    );
  }

  if (failed) {
    process.exitCode = 1;
  }
};
