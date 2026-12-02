import { projectRun } from '../scaffold/packageManager';

import type { LintFinding, Severity, SourcePlace } from './types';
import type { TextChange } from '../fix/sourceEdits';

/** The skills' references a project carries, where each practice is explained at length. */
const REFERENCE = '.claude/skills/plitzi-authoring/reference';

/**
 * Every rule `plitzi space lint` reads the space's source with: what it finds, how much it matters, and where the practice
 * is explained. What authoring suggests about the space it authors to is relayed besides, under authoring's own codes.
 */
export const LINT_RULES = {
  'file-too-long': {
    severity: 'warning',
    means: 'a file of the space too long to read whole',
    docs: `${REFERENCE}/structure.md`
  },
  'pages-in-one-file': {
    severity: 'warning',
    means: 'several pages written in one file',
    docs: `${REFERENCE}/structure.md`
  },
  'inline-records': {
    severity: 'warning',
    means:
      'a long list of records written inline in the space’s code and rendered by it — not a table a type is derived from, which is the code’s',
    docs: `${REFERENCE}/data-and-visibility.md`
  },
  'colour-not-token': {
    severity: 'warning',
    means: 'a colour written out where a token of the space belongs',
    docs: `${REFERENCE}/colours-and-motion.md`
  },
  'repeated-css': {
    severity: 'warning',
    means: 'the same CSS written in several places',
    docs: `${REFERENCE}/layouts.md`
  },
  'special-case-in-map': {
    severity: 'warning',
    means: 'one row of a list singled out by its id inside the `map` that renders it',
    docs: `${REFERENCE}/structure.md`
  },
  'positional-id': {
    severity: 'warning',
    means: 'an element named by its position (`container-45`) in code that is maintained',
    docs: `${REFERENCE}/structure.md`
  },
  'longhand-css': {
    severity: 'warning',
    means: 'the longhands one shorthand writes, spelled out one by one (`paddingTop` … `paddingLeft` for `padding`)',
    docs: `${REFERENCE}/elements-and-styles.md`
  },
  'longer-style-shape': {
    severity: 'warning',
    means: 'a style wrapped in a shape that says nothing more: `{ css: rules }` alone, `{ desktop: rules }` alone',
    docs: `${REFERENCE}/elements-and-styles.md`
  },
  'main-attribute-in-bind': {
    severity: 'warning',
    means: 'an element’s main attribute bound in `bind` where `from` (and `as`) says it',
    docs: `${REFERENCE}/data-and-visibility.md`
  },
  'plain-bind-array': {
    severity: 'warning',
    means: 'attributes bound as they are, written as the array where the map `{ attribute: source }` says it',
    docs: `${REFERENCE}/data-and-visibility.md`
  },
  'repeated-elements': {
    severity: 'warning',
    means:
      'the same element tree written out again, differing only in what it says: one function that takes what differs',
    docs: `${REFERENCE}/structure.md`
  },
  'unused-file': {
    severity: 'warning',
    means: 'a file of the space’s folder nothing the space imports reaches',
    docs: `${REFERENCE}/structure.md`
  },
  'disable-names-suggestion': {
    severity: 'warning',
    means:
      'a `plitzi-lint-disable` comment naming a suggestion of authoring’s, which only `quiet` on its element silences',
    docs: `${REFERENCE}/structure.md`
  },
  'selector-instance': {
    severity: 'warning',
    means:
      'a test’s selector naming a component’s instance by `data-plitzi-el` — it finds nothing, so a test that it is hidden passes',
    docs: `${REFERENCE}/testing.md`
  },
  'space-does-not-author': {
    severity: 'error',
    means: 'the space does not author, so what authoring suggests about it could not be read',
    docs: projectRun('author')
  },
  'project-layout': {
    severity: 'error',
    means: `the project laid out where its server and \`${projectRun('author')}\` refuse to start — each error is \`plitzi doctor\`’s to say`,
    docs: 'plitzi doctor'
  },
  'source-unreadable': {
    severity: 'error',
    means: 'the space’s source could not be read',
    docs: 'plitzi doctor'
  }
} as const satisfies Record<string, { severity: Severity; means: string; docs: string }>;

export type LintCode = keyof typeof LINT_RULES;

/** A finding of one of this command's own rules, its severity and docs taken from the catalogue. */
export const finding = (code: LintCode, message: string, place?: SourcePlace, others?: SourcePlace[]): LintFinding => ({
  code,
  severity: LINT_RULES[code].severity,
  origin: 'source',
  message,
  ...(place ? { file: place.file, line: place.line, column: place.column } : {}),
  ...(others && others.length > 0 ? { others } : {}),
  docs: LINT_RULES[code].docs
});

/** A finding `plitzi space lint --fix` can write: the edit that says the same thing shorter, in the file it is in. */
export const fixable = (
  each: LintFinding,
  changes: readonly TextChange[],
  orphans?: readonly string[]
): LintFinding => ({
  ...each,
  fix: { changes, ...(orphans && orphans.length > 0 ? { orphans } : {}) }
});
