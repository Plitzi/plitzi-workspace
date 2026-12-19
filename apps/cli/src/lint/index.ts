import fs from 'node:fs/promises';
import path from 'node:path';

import chalk from 'chalk';

import { isSuggestionCode, SUGGESTIONS_NOTE } from '@plitzi/sdk-authoring';
import { checkProjectLayout } from '@plitzi/sdk-shared/project';

import { finding } from './catalog';
import { withoutDisabled } from './directives';
import { documentsDigest, fixSource } from './fix';
import { RULES } from './rules';
import { readSpaceSources } from './sources';
import { authoringFindings } from './suggestions';
import { projectHere, readPackageJson } from '../commands/project/existingProject';
import { blockingLegacy } from '../commands/project/legacyLayout';
import { fail } from '../commands/shared/terminal';
import { unifiedDiff } from '../fix/diff';
import { loadTypeScript } from '../projectTypeScript';
import { projectExec, projectRun } from '../scaffold/packageManager';
import { DATA_DIR, SPACE_DIR, SPACE_ENTRY } from '../scaffold/paths';
import { CLI_VERSION } from '../scaffold/project';

import type { FixOutcome } from './fix';
import type { LintContext, LintFinding, Severity } from './types';
import type TypeScript from 'typescript';

export type { LintFinding, Severity } from './types';

/**
 * `plitzi space lint`: the space's SOURCE read for good practices, eslint's way — each finding at its file and line, with
 * what to write instead. What it reads is how the space is written: a file too long to read whole, every page in one
 * file, rows of data inline, a colour where a token belongs, the same CSS copied, a row singled out inside a `map`, a
 * name the builder minted, a file nothing imports. Beside them, what authoring suggests about the space it authors to
 * (`suggestions`), whatever their codes, at the line that wrote each element.
 *
 * Not whether the space is valid — `npm run author` — nor a page as it renders — `plitzi page check` — nor the project
 * around it — `plitzi doctor`: every report says so (`notChecked`).
 *
 * Exit code 1 when anything is an error; with `--strict` a warning too, with `--max-warnings <n>` more than n of them —
 * so a CI step or a pre-commit hook can hold a space to it.
 *
 *   plitzi space lint
 *   plitzi space lint --json
 *   plitzi space lint --max-warnings 0
 */

export interface LintOptions {
  json?: boolean;
  /** Warnings fail too. */
  strict?: boolean;
  /** More warnings than this fail. */
  maxWarnings?: number;
  /** Another copy of the project — the run's, a worktree of HEAD — its findings left out: only what is new here. */
  against?: string;
  /** Every finding with a fix written — kept only when the space authors to the same documents with them. */
  fix?: boolean;
  /** What `--fix` checks itself with, in a process of its own: the digest of what the space authors to, as JSON. */
  documentsDigest?: boolean;
}

/**
 * A finding as it is told apart from another copy's: its file, its code and its words — never its line, which a change
 * above it moves. A run's tester wrote a script to lint two folders and compare what a refactor added.
 */
const sameFinding = (each: LintFinding): string => `${each.file ?? ''}\u0000${each.code}\u0000${each.message}`;

/** What `here` finds that `there` does not — each as often as here holds it more — and how many are alike or gone. */
export const newFindings = (
  here: readonly LintFinding[],
  there: readonly LintFinding[]
): { fresh: LintFinding[]; same: number; gone: number } => {
  const left = new Map<string, number>();
  for (const each of there) {
    left.set(sameFinding(each), (left.get(sameFinding(each)) ?? 0) + 1);
  }

  const fresh = here.filter(each => {
    const count = left.get(sameFinding(each)) ?? 0;
    if (count === 0) {
      return true;
    }

    left.set(sameFinding(each), count - 1);

    return false;
  });
  const gone = [...left.values()].reduce((sum, count) => sum + count, 0);

  return { fresh, same: here.length - fresh.length, gone };
};

/**
 * What `plitzi space lint` does not check, and what does — said in every report, so nobody takes a clean lint for a space
 * that authors, a page that renders or a project that installs.
 */
export const NOT_CHECKED = [
  { what: 'whether the space authors — what it refuses and warns of', by: projectRun('author') },
  { what: 'a page as it renders', by: 'plitzi page check' },
  { what: 'the project around the space — packages, configs, imports, plugins, data files', by: 'plitzi doctor' }
] as const;

export interface LintReport {
  cli: string;
  /** Always the space's source, as written — never the project around it nor the page it renders (`notChecked`). */
  scope: 'space-source';
  notChecked: typeof NOT_CHECKED;
  project: { root: string; name: string; entry: string; files: number };
  ok: boolean;
  strict: boolean;
  maxWarnings?: number;
  counts: Record<Severity, number>;
  findings: LintFinding[];
  /** With `--against`: the copy compared with, and its findings left out (`same`) or gone here — `findings` the new. */
  against?: { dir: string; same: number; gone: number };
}

/** Where a space is, and what is not part of it, for the rules. */
export interface SpaceSourceOptions {
  root: string;
  entry: string;
  spaceDir: string;
  dataDir: string;
  /** Folders of the project the space may import from that are not the space: its plugins. */
  excluded: readonly string[];
}

/** A rule that could not finish says so, as what it is — never a lint that crashes on the space it reads. */
const guarded = (rule: (context: LintContext) => LintFinding[], context: LintContext): LintFinding[] => {
  try {
    return rule(context);
  } catch (error) {
    return [
      finding(
        'source-unreadable',
        `A rule could not finish reading the source: ${error instanceof Error ? error.message : String(error)}`
      )
    ];
  }
};

/** The source rules' findings, without what the source says to leave out: what a space is written as. */
export const lintSpaceSource = async (
  ts: typeof TypeScript,
  options: SpaceSourceOptions
): Promise<{ findings: LintFinding[]; files: number }> => {
  const { files, unreached } = await readSpaceSources(ts, options);
  const context: LintContext = {
    ts,
    root: options.root,
    entry: options.entry,
    dataDir: options.dataDir,
    files,
    unreached
  };

  return {
    findings: withoutDisabled(
      RULES.flatMap(rule => guarded(rule, context)),
      files
    ),
    files: files.length
  };
};

const SEVERITY_ORDER: Record<Severity, number> = { error: 0, warning: 1, info: 2 };

/** By file — what is about no file last — then by where in it, then the worse first. */
const byPlace = (a: LintFinding, b: LintFinding): number =>
  (a.file === undefined ? 1 : 0) - (b.file === undefined ? 1 : 0) ||
  (a.file ?? '').localeCompare(b.file ?? '') ||
  (a.line ?? 0) - (b.line ?? 0) ||
  (a.column ?? 0) - (b.column ?? 0) ||
  SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];

export const reportOf = (
  project: LintReport['project'],
  findings: readonly LintFinding[],
  { strict, maxWarnings }: { strict: boolean; maxWarnings?: number }
): LintReport => {
  const counts: Record<Severity, number> = { error: 0, warning: 0, info: 0 };
  findings.forEach(each => {
    counts[each.severity]++;
  });

  return {
    cli: CLI_VERSION,
    scope: 'space-source',
    notChecked: NOT_CHECKED,
    project,
    ok:
      counts.error === 0 &&
      (!strict || counts.warning === 0) &&
      (maxWarnings === undefined || counts.warning <= maxWarnings),
    strict,
    ...(maxWarnings === undefined ? {} : { maxWarnings }),
    counts,
    // A fix's offsets are `--fix`'s to write, not a reader's: a report says only that there is one.
    findings: [...findings].sort(byPlace).map(({ fix, ...each }) => (fix ? { ...each, fixable: true } : each))
  };
};

/** In a file, a rule's findings past this many are counted rather than listed: `--json` lists every one. */
const LISTED_PER_RULE = 5;

const SEVERITY_TEXT: Record<Severity, string> = {
  error: chalk.red('error'),
  warning: chalk.yellow('warning'),
  info: chalk.dim('info')
};

const plural = (count: number, word: string): string => `${String(count)} ${word}${count === 1 ? '' : 's'}`;

const fileText = (title: string, findings: readonly LintFinding[], said: Set<string>): string[] => {
  const listed = new Map<string, number>();
  const lines = [chalk.underline(title)];
  for (const each of findings) {
    const shown = listed.get(each.code) ?? 0;
    listed.set(each.code, shown + 1);
    if (shown < LISTED_PER_RULE) {
      const where = each.line === undefined ? '-' : `${String(each.line)}:${String(each.column ?? 1)}`;
      // A message said already is named by its code: a run's lint said one sentence again in every file, 20k a call.
      const message = said.has(`${each.code}\u0000${each.message}`) ? chalk.dim('as above') : each.message;
      said.add(`${each.code}\u0000${each.message}`);
      lines.push(
        `  ${chalk.dim(where.padEnd(8))} ${SEVERITY_TEXT[each.severity]}  ${message}  ${chalk.dim(each.code)}`
      );
    }
  }

  for (const [code, total] of listed) {
    if (total > LISTED_PER_RULE) {
      lines.push(
        chalk.dim(`  … and ${String(total - LISTED_PER_RULE)} more ${code} in this file (--json lists every one)`)
      );
    }
  }

  return [...lines, ''];
};

/** Where the codes found are explained, each place once: a skill's reference, or `plitzi explain <code>`. */
const docsOf = (report: LintReport): string => {
  const docs = new Map<string, string[]>();
  for (const each of report.findings) {
    const key = each.origin === 'authoring' ? projectExec('plitzi explain <code>') : each.docs;
    const codes = docs.get(key) ?? [];
    if (!codes.includes(each.code)) {
      docs.set(key, [...codes, each.code]);
    }
  }

  return [...docs].map(([where, codes]) => `${codes.join(', ')}: ${where}`).join('; ');
};

/** What made warnings fail, when no error did. */
const failedBy = ({ counts, strict, maxWarnings }: LintReport): string => {
  if (counts.error > 0) {
    return '';
  }

  if (strict) {
    return ' (--strict: warnings fail too)';
  }

  return maxWarnings === undefined ? '' : ` (--max-warnings ${String(maxWarnings)})`;
};

export const reportText = (report: LintReport): string => {
  const { project, counts } = report;
  const lines = [
    chalk.bold(
      `plitzi space lint — ${project.name} (the space's source: ${plural(project.files, 'file')} from ${project.entry})`
    ),
    ''
  ];
  const groups = new Map<string, LintFinding[]>();
  for (const each of report.findings) {
    const title = each.file ?? 'the space (no one line wrote it)';
    groups.set(title, [...(groups.get(title) ?? []), each]);
  }

  const said = new Set<string>();
  for (const [title, findings] of groups) {
    lines.push(...fileText(title, findings, said));
  }

  if (report.against) {
    lines.push(
      chalk.dim(
        `Against ${report.against.dir}: ${plural(report.findings.length, 'finding')} new here — ${String(report.against.same)} as there, ${String(report.against.gone)} there and gone here.`
      )
    );
  }

  if (report.findings.length > 0) {
    lines.push(chalk.dim(`What each means and what to write instead: the docs of each code — ${docsOf(report)}.`));
  }

  const fixable = report.findings.filter(each => each.fixable).length;
  if (fixable > 0) {
    lines.push(
      chalk.dim(
        `${plural(fixable, 'finding')} can be written for you — \`plitzi space lint --fix\` writes each, and keeps it only where the space authors to the same documents.`
      )
    );
  }

  // Only one about an element somebody wrote is quieted on it; one about what the space lacks is answered by writing it.
  const suggested = [
    ...new Set(
      report.findings.filter(each => each.origin === 'authoring' && each.file !== undefined).map(each => each.code)
    )
  ];
  if (suggested.length > 0) {
    lines.push(
      chalk.dim(
        `Authoring's suggestions (${suggested.join(', ')}) are quieted on the element they are about — \`quiet: ['${suggested[0]}']\` — not by a \`plitzi-lint-disable\` comment, which silences only lint's own codes.`
      )
    );
  }

  // What to do with them, as the MCP and `author` say it beside theirs: the agent's call, a reshape asked first.
  if (report.findings.some(each => each.origin === 'authoring' && isSuggestionCode(each.code))) {
    lines.push(chalk.dim(SUGGESTIONS_NOTE));
  }

  const summary = [
    plural(counts.error, 'error'),
    plural(counts.warning, 'warning'),
    ...(counts.info > 0 ? [`${String(counts.info)} noted`] : [])
  ].join(', ');
  lines.push(
    chalk.dim(`Not checked here: ${report.notChecked.map(({ what, by }) => `${what} (\`${by}\`)`).join('; ')}.`),
    report.ok
      ? chalk.green(`${counts.warning + counts.info === 0 ? 'Clean' : 'Passes'} — ${summary}.`)
      : chalk.red(`${summary}${failedBy(report)}.`)
  );

  return lines.join('\n');
};

/** A project whose space is written in it: what `lint` and `space watch` read. */
export interface SpaceProject {
  root: string;
  name: string;
  mode: 'server' | 'client';
}

/** The project whose space `command` reads, or why there is none — said, `doing` naming what it is for. */
export const spaceProject = async (
  command = 'plitzi space lint',
  doing = 'whose space to lint'
): Promise<SpaceProject | undefined> => {
  const project = await projectHere(doing);
  if (!project) {
    return undefined;
  }

  const legacy = await blockingLegacy(project.root);
  if (legacy.length > 0) {
    fail(
      'old-layout',
      `The project is laid out as an older CLI left it (${legacy.map(place => place.found).join(', ')}): \`plitzi doctor --fix\` moves it to where lint reads the space, ${SPACE_DIR}/.`
    );

    return undefined;
  }

  if (project.plitzi?.kind !== 'project' || project.plitzi.source !== 'local') {
    fail(
      'not-a-project',
      `${command} reads a space written in the project — ${SPACE_ENTRY}, as \`plitzi create --source local\` writes it. A space kept on Plitzi is read in the builder or over the MCP, and followed with \`plitzi space activity\`.`
    );

    return undefined;
  }

  const root = await fs.realpath(project.root);
  const name = (await readPackageJson(root))?.name ?? path.basename(root);

  return { root, name, mode: project.plitzi.mode };
};

/**
 * Every finding about the space's source — the source rules', and what authoring suggests about the space it authors to
 * — and how many files it was read from. One reading for `lint` and the passes of `space watch`.
 */
/** The source rules' findings alone — what `--fix` reads again after each pass, without authoring the space. */
const sourceFindings = async ({ root, mode }: SpaceProject): Promise<{ findings: LintFinding[]; files: number }> => {
  const ts = loadTypeScript(root);

  return ts
    ? await lintSpaceSource(ts, {
        root,
        entry: SPACE_ENTRY,
        spaceDir: SPACE_DIR,
        dataDir: mode === 'server' ? DATA_DIR : 'public/data',
        excluded: ['src/plugins', DATA_DIR, 'vendor']
      })
    : {
        findings: [
          finding(
            'source-unreadable',
            'The project installs no TypeScript, which lint reads the source with: install the project’s dependencies (`plitzi doctor` says what is missing).'
          )
        ],
        files: 0
      };
};

export const spaceFindings = async (project: SpaceProject): Promise<{ findings: LintFinding[]; files: number }> => {
  const { root, mode } = project;
  const source = await sourceFindings(project);
  // The layout is the doctor's to say, error by error: here, one line that it stops the space from authoring at all.
  const layoutErrors = checkProjectLayout(root, { mode, space: 'local' }).filter(each => each.level === 'error');
  const findings = [
    ...source.findings,
    ...(layoutErrors.length > 0
      ? [
          finding(
            'project-layout',
            `The project's layout has ${plural(layoutErrors.length, 'error')}, which stop its server and \`${projectRun('author')}\` — \`plitzi doctor\` says each and what fixes it; what authoring suggests is read once they are fixed.`
          )
        ]
      : await authoringFindings(root))
  ];

  return { findings, files: source.files };
};

/** What `--fix` wrote and what it left, said: every file, and why one was not written. */
const fixText = (outcome: FixOutcome, left: number): string =>
  [
    ...outcome.written.map(({ file, before, after }) => unifiedDiff(file, before, after)),
    outcome.written.length > 0
      ? chalk.green(
          `Wrote the fixes of ${plural(outcome.written.length, 'file')}: the space authors to the same documents with them. Typecheck the project before calling it done.`
        )
      : chalk.yellow('Nothing was written.'),
    ...outcome.refused.map(({ file, why }) => chalk.yellow(`  - ${file}: ${why}`)),
    left > 0
      ? `${plural(left, 'finding')} left without a fix written — \`plitzi space lint\` says each, and what to write instead.`
      : ''
  ]
    .filter(Boolean)
    .join('\n');

export const lint = async (options: LintOptions): Promise<void> => {
  const project = await spaceProject();
  if (!project) {
    return;
  }

  const { root, name } = project;
  if (options.documentsDigest) {
    console.log(JSON.stringify(await documentsDigest(root)));

    return;
  }

  if (options.fix) {
    const ts = loadTypeScript(root);
    if (!ts) {
      fail(
        'missing',
        'The project installs no TypeScript, which --fix reads and writes the source with: install its dependencies.'
      );

      return;
    }

    const found = await sourceFindings(project);
    const outcome = await fixSource(ts, root, async () => (await sourceFindings(project)).findings, found.findings);
    const left = (await sourceFindings(project)).findings.length;
    console.log(options.json ? JSON.stringify({ ...outcome, left }) : fixText(outcome, left));
    if (outcome.refused.length > 0) {
      process.exitCode = 1;
    }

    return;
  }

  const { findings, files } = await spaceFindings(project);
  const there =
    options.against === undefined
      ? undefined
      : await spaceFindings({ ...project, root: await fs.realpath(path.resolve(options.against)) });
  const compared = there ? newFindings(findings, there.findings) : undefined;
  const report = reportOf({ root, name, entry: SPACE_ENTRY, files }, compared?.fresh ?? findings, {
    strict: Boolean(options.strict),
    maxWarnings: options.maxWarnings
  });
  if (compared && options.against !== undefined) {
    report.against = { dir: options.against, same: compared.same, gone: compared.gone };
  }
  console.log(options.json ? JSON.stringify(report) : reportText(report));
  if (!report.ok) {
    process.exitCode = 1;
  }
};
