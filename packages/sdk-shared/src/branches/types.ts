import { slugOf } from '../helpers/slug';

import type { ChangeKind } from '../history/types';
import type { TestsStanding } from '../spaceTests/types';
import type { Environment } from '../types/CommonTypes';

/**
 * A branch: a named copy of the draft, edited apart — in the builder, by an agent, by `plitzi space push` from a project
 * that follows one — put to review, then merged into the draft. It is made from an environment (`main`, today) and is
 * never one: people and agents name it apart (`WorkingPlace`). Its documents are kept apart under their own key,
 * `branch:<name>` (`BranchDocumentsKey`) — where they are kept, never what anybody works on.
 */

export const BRANCH_PREFIX = 'branch:';

export type BranchDocumentsKey = `branch:${string}`;

/**
 * The key a space's documents are kept by: an environment's (`main`, a published one), or a branch's own
 * (`branch:<name>`). Storage and the platform's own calls only — what is said to people and agents is a `WorkingPlace`
 * (`workingPlaceOf`, `documentsOf`).
 */
export type DocumentsKey = Environment | BranchDocumentsKey;

/**
 * A branch's name: lowercase words with one dash between each, 40 characters at most, as it reads in an address — its
 * preview's label is `<name>--b-<branch>-…`, which a `--` in the branch would make read two ways.
 */
export const BRANCH_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The longest a branch's name is. */
export const BRANCH_NAME_MOST = 40;

/** The name a person's words make: `Menú de Navidad` is `menu-de-navidad` — empty when they hold no letter or digit. */
export const branchNameFrom = (words: string): string => slugOf(words).slice(0, BRANCH_NAME_MOST).replace(/-+$/, '');

export const isBranchName = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= BRANCH_NAME_MOST && BRANCH_NAME.test(value);

export const isBranchDocumentsKey = (value: unknown): value is BranchDocumentsKey =>
  typeof value === 'string' && value.startsWith(BRANCH_PREFIX) && isBranchName(value.slice(BRANCH_PREFIX.length));

export const branchDocumentsKey = (name: string): BranchDocumentsKey => `branch:${name}`;

export const branchNameOf = (documents: BranchDocumentsKey): string => documents.slice(BRANCH_PREFIX.length);

/**
 * Where something is worked on, as people and agents say it: an environment and, apart from it, a branch of it (made
 * from `main`, today). `branch:<name>` is only where a branch's documents are kept — never said as an environment.
 */
export type WorkingPlace = { environment: Environment; branch?: string };

/** Every environment a place may name: the draft, and the three a version is kept in. */
export const ENVIRONMENTS_OF_A_SPACE = [
  'main',
  'development',
  'staging',
  'production'
] as const satisfies readonly Environment[];

export const isEnvironmentOfASpace = (value: unknown): value is Environment =>
  typeof value === 'string' && (ENVIRONMENTS_OF_A_SPACE as readonly string[]).includes(value);

/**
 * The environments a branch is made from: `main`, today. Every place is said and checked as its environment and, apart,
 * its branch, so a branch made from another environment is this list grown — never a second way of saying it.
 */
export const BRANCHES_FROM = ['main'] as const satisfies readonly Environment[];

/**
 * The place a documents' key is kept for — at the storage boundary only, reading back what it stored. A branch's key
 * holds its name: its environment is the one branches are made from.
 */
export const workingPlaceOf = (documents: DocumentsKey): WorkingPlace =>
  isBranchDocumentsKey(documents)
    ? { environment: BRANCHES_FROM[0], branch: branchNameOf(documents) }
    : { environment: documents };

/**
 * The place a stored key names, read back defensively — a row keeps it as text: none for text that is no documents' key,
 * never a guess.
 */
export const placeOfDocuments = (stored: unknown): WorkingPlace | undefined =>
  isBranchDocumentsKey(stored) || isEnvironmentOfASpace(stored) ? workingPlaceOf(stored) : undefined;

/** Where a place's documents are kept — at the storage boundary only: a branch's own, or the environment's. */
export const documentsOf = ({ environment, branch }: WorkingPlace): DocumentsKey =>
  branch === undefined ? environment : branchDocumentsKey(branch);

/**
 * A place as one string, for what keys a cache — never stored, never said: `main`, `main/menu`. An environment alone
 * keys as it always has, so a cache made before branches is read the same.
 */
export const placeKey = ({ environment, branch }: { environment: string; branch?: string }): string =>
  branch === undefined ? environment : `${environment}/${branch}`;

/** Whether two places are the same: the same environment, and the same branch of it or none. */
export const samePlace = (a: WorkingPlace, b: WorkingPlace): boolean =>
  a.environment === b.environment && a.branch === b.branch;

export type WorkingPlaceRead = { ok: true; place: WorkingPlace } | { ok: false; error: string };

/**
 * A place as a caller wrote it — GraphQL arguments, a tool's input, a query string, headers — checked: an environment
 * of the space (`main` when none is said) and, apart, a branch of it by name. Each way of getting it wrong is said with
 * what to write: a branch given as an environment, a name that is no branch's, a branch of an environment none is made
 * from. One reading for every surface.
 */
export const readWorkingPlace = (input: { environment?: unknown; branch?: unknown }): WorkingPlaceRead => {
  const environment = input.environment ?? 'main';
  const branch = input.branch ?? undefined;
  if (isBranchDocumentsKey(environment)) {
    return {
      ok: false,
      error: `A branch is not an environment: name it apart — { environment: "main", branch: "${branchNameOf(environment)}" }.`
    };
  }

  if (!isEnvironmentOfASpace(environment)) {
    return {
      ok: false,
      error: `environment is one of ${ENVIRONMENTS_OF_A_SPACE.join(', ')}: ${JSON.stringify(environment)} is not one.`
    };
  }

  if (branch === undefined) {
    return { ok: true, place: { environment } };
  }

  if (!isBranchName(branch)) {
    return {
      ok: false,
      error: `branch is a branch's name — lowercase words joined by "-": ${JSON.stringify(branch)} is not one.`
    };
  }

  if (!(BRANCHES_FROM as readonly string[]).includes(environment)) {
    return {
      ok: false,
      error: `A branch is made from ${BRANCHES_FROM.join(' or ')}: ${environment} has none — leave branch out, or name ${BRANCHES_FROM[0]}.`
    };
  }

  return { ok: true, place: { environment, branch } };
};

/**
 * What a builder works on, said with each request — every write, those that name no place too: on a branch, the
 * platform takes only what writes the branch's design, whatever the write names — the draft is never changed from
 * inside a branch. Two headers, as the place is two things.
 */
export const WORKING_ENVIRONMENT_HEADER = 'x-plitzi-environment';
export const WORKING_BRANCH_HEADER = 'x-plitzi-branch';

/**
 * A request's variables at a place: the place's own — `environment` and, apart, `branch` — unless the request names one
 * itself (either key, `null` included), whose word stands: one that names `main` reads the draft, wherever it is asked.
 */
export const variablesAt = (
  { environment, branch }: WorkingPlace,
  variables: Record<string, unknown> = {}
): Record<string, unknown> =>
  Object.hasOwn(variables, 'environment') || Object.hasOwn(variables, 'branch')
    ? variables
    : { environment, ...(branch === undefined ? {} : { branch }), ...variables };

/** The headers that say a place. */
export const workingPlaceHeaders = ({ environment, branch }: WorkingPlace): Record<string, string> => ({
  [WORKING_ENVIRONMENT_HEADER]: environment,
  ...(branch === undefined ? {} : { [WORKING_BRANCH_HEADER]: branch })
});

/** The place a request's headers say, checked — none said, none read (`undefined`): no builder sent it. */
export const workingPlaceFromHeaders = (
  headers: Record<string, string | string[] | undefined>
): WorkingPlaceRead | undefined => {
  const environment = headers[WORKING_ENVIRONMENT_HEADER];
  const branch = headers[WORKING_BRANCH_HEADER];
  if (environment === undefined && branch === undefined) {
    return undefined;
  }

  return readWorkingPlace({ environment, branch });
};

/** A branch as the builder lists it: its name, who made it and when, how many changes it holds, whether it was merged. */
/** One change made on a branch: when, by whom, and what it did, said as the Activity says it. */
export type BranchChange = {
  seq: number;
  /** Milliseconds. */
  at: number;
  by: { userId: number | null; name: string };
  summary: string;
  /**
   * What it changed, a line each as the Activity says it (`describeChange`) — the first {@link BRANCH_CHANGE_LINES_MOST};
   * what its point in the graph opens to. None for a change kept before they were.
   */
  lines?: string[];
  /**
   * How many lines `lines` leaves out, past {@link BRANCH_CHANGE_LINES_MOST}: they are in the Activity. None when it says
   * them all — a list cut short says so, or whoever reads it takes it for the whole change.
   */
  linesLeftOut?: number;
};

/** How many lines of one change a branch's point says: the rest is in the Activity. */
export const BRANCH_CHANGE_LINES_MOST = 12;

/** A merge of a branch into the draft: when, by whom, and the branch's change it was merged at. */
export type BranchMerge = { at: number; by: string; seq: number };

/** How many of a branch's latest changes it lists: what its line shows. */
export const BRANCH_CHANGES_LISTED = 20;

export type BranchSummary = {
  name: string;
  /** The environment it was made from. */
  environment: Environment;
  createdBy: { userId: number | null; name: string };
  /** Milliseconds. */
  createdAt: number;
  /** Its latest change: what a review of it approves. 0 before its first. */
  seq: number;
  /** Merged and closed: its documents went, the record that it was stays. */
  merged?: { at: number; by: string };
  /**
   * Each time it was merged into the draft, the oldest first — the one that closed it too. A branch merged and kept open
   * goes on from there, as in git: what it brings next is what it changed since, its base the branch as it was merged.
   */
  merges?: BranchMerge[];
  /** Its latest changes, the latest first — kept with it once it is merged: what its line in the graph is drawn from. */
  changes: BranchChange[];
  /**
   * Where the branch is drawn as it is now — its design over the draft's code and data — for whoever is given it (a
   * client, before it is merged): the address is the access, never for search. None once it is merged.
   */
  previewUrl?: string;
};

/** One thing a branch and the draft both changed since the branch was made, differently: the person picks which stays. */
export type BranchConflict = {
  /**
   * What a merge's choice names: `element:hero@1f0c9a2b` — what it is about, and which values were seen. Another once
   * either side changes it again, so a choice never settles what nobody looked at.
   */
  key: string;
  /** What the branch did. */
  said: string;
  /** What the draft did. */
  inDraft: string;
  /** Who changed it last on the draft. */
  draftBy?: string;
  /** What each side left of what both changed; none when it is a whole thing — kept by one, removed by the other. */
  parts: { part: string; branch: string; draft: string }[];
};

/**
 * A branch against the draft: what it changes, said as the Activity says it; what it and the draft both changed since it
 * was made (`conflicts`, to choose between); and the other open branches that change some of the same (`overlaps`).
 */
export type BranchComparison = {
  lines: string[];
  conflicts: BranchConflict[];
  overlaps: { name: string; said: string[] }[];
  /**
   * What the merge would leave wrong that neither side has wrong now — a link to a page the draft removed, a class
   * deleted and still worn. Said, never refused: it is mended on the draft or on the branch.
   */
  breaks: string[];
  /** Whether a review approved the branch as it is now, with no conflict: what a merge waits for. */
  approved: boolean;
  /**
   * What the draft changed since the branch was made or last brought up to it — what "Update from the draft" carries
   * in, `conflicts` the ones of them the branch changes too. None when it is up to date.
   */
  behind: string[];
  /**
   * Whether the draft has everything the branch changes already — the same changes made there, or merged from another
   * branch: there is nothing to review nor merge, as for a branch that changes nothing.
   */
  alreadyInDraft: boolean;
  /**
   * The lines of `lines` the draft has already — the same thing changed to the same end there since the branch was
   * made: merging them changes nothing. All of them, and `alreadyInDraft` says so.
   */
  inDraft: string[];
  /** The elements the branch changes — themselves, or the style kept on their name — by their names. */
  elements: string[];
  /**
   * What kinds of the space the branch changes (`ChangeKind`): elements, tokens, classes, fonts… — what the builder marks
   * on its sidebar, each panel that holds some of it.
   */
  kinds: ChangeKind[];
  /** How the space's tests stand on the two joined, when they were played there: a merge waits for them to pass. */
  tests?: TestsStanding;
};

/**
 * A branch an agent may work on: open — made, neither merged nor removed — and whether a review holds it read only
 * until its reviewers decide. What the MCP checks a `branch` against, and lists in its primer.
 */
export type OpenBranch = {
  name: string;
  /** The environment it was made from. */
  environment: Environment;
  underReview: boolean;
};

/** How an update from the draft settles a conflict: the branch's version stays, or the draft's. */
export type MergeChoice = 'branch' | 'main';

/**
 * A branch refused, in the platform's words — `code` says why: `bad-input` (its name), `not-found`, `plan-required`,
 * `conflicts` (an update settles each, `branch` or `main`, before a review or a merge), `not-approved` (a merge waits for a review approving it as it is),
 * `changes-nothing`, `busy` (somebody else is merging or updating it right now).
 */
export type BranchRefusal = { done: false; reason: string; code?: string };

/** A branch made, brought up to the draft, merged or removed — what it carried in, for an update or a merge. */
export type BranchOutcome = { done: true; branch?: BranchSummary; carried?: number } | BranchRefusal;
