import { AUTHORING_CODES, authoringCodeEntry } from '../schema/codes';

import type { SKETCH_CODES } from '../schema/codes/sketches';
import type { SketchIssue } from '@plitzi/sdk-shared/sketch';

export type SketchCode = keyof typeof SKETCH_CODES;

/** Something wrong with a sketch: where — its page, its layer or object — what, and what to write instead. */
export type SketchProblem = SketchIssue & {
  code: SketchCode;
};

/** Whether a code is of what a sketch is made of: refused for anyone, never passed by an intent. */
export const isSketchMadeOfCode = (code: SketchCode): boolean => AUTHORING_CODES[code].kind === 'refused';

/**
 * What stops a write. A person is told and not stopped, but for what a sketch is made of; an agent is held to it all,
 * and only an intent passes a check of how a page reads or will convert.
 */
export const blockingSketchProblems = (
  problems: readonly SketchProblem[],
  writer: 'person' | 'agent'
): SketchProblem[] =>
  problems.filter(problem =>
    isSketchMadeOfCode(problem.code) ? true : writer === 'agent' && problem.intended === undefined
  );

/** A problem as a line, with the fix its code's row says — one read off an answer included, whose code is a string. */
export const describeSketchProblem = (problem: SketchIssue): string => {
  const fix = authoringCodeEntry(problem.code)?.fix;

  return `[${problem.code}] ${problem.message}${fix ? ` — ${fix}` : ''}`;
};
