import { testsHold } from '@plitzi/sdk-shared/spaceTests';

import type { TestsStanding } from '@plitzi/sdk-shared/spaceTests';

/** A content the space's tests are asked of: a version, a branch joined with the draft, or the draft to be saved. */
export type TestedSubject =
  | { environment: string; revision: number }
  | { branch: string }
  /** The draft, and the environment it would be saved to: whose domains show it as it is saved. None: published as is. */
  | { draft: true; into?: string };

/** The subject as one word: asked again when it changes, and only then. */
export const subjectKey = (subject: TestedSubject | undefined): string | undefined => {
  if (!subject) {
    return undefined;
  }

  if ('branch' in subject) {
    return `branch:${subject.branch}`;
  }

  return 'draft' in subject
    ? `draft:${subject.into ?? ''}`
    : `version:${subject.environment}:${String(subject.revision)}`;
};

/** What the platform is asked for a subject. Its environment always named: the builder fills in its own otherwise. */
export const subjectVariables = (subject: TestedSubject): Record<string, unknown> => {
  if ('branch' in subject) {
    return { environment: 'main', branch: subject.branch };
  }

  return 'draft' in subject
    ? { environment: 'main', ...(subject.into ? { into: subject.into } : {}) }
    : { environment: subject.environment, revision: subject.revision };
};

/** Whether the tests stand in the way: read, not passing, and no reason written to go on without them. */
export const standsInTheWay = (standing: TestsStanding | undefined, despite: string): boolean =>
  standing !== undefined && !testsHold(standing) && !despite.trim();

/** The reason to go on, as a publish or a merge carries it: none over tests that pass, nor when none was written. */
export const despiteVariables = (standing: TestsStanding | undefined, despite: string): { despiteTests?: string } => {
  const why = despite.trim();

  return why && standing !== undefined && !testsHold(standing) ? { despiteTests: why } : {};
};
