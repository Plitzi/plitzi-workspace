import type { Environment } from '../types/CommonTypes';

/**
 * A branch: a named copy of the draft, edited apart — in the builder, by an agent, by `plitzi space push --branch` —
 * put to review, then merged into the draft. Its documents are an environment of their own, `branch:<name>`: every
 * writer reaches it as it reaches the draft, and none publishes it. Never a published environment (`Environment`),
 * which stays the draft and the three a version is kept in.
 */

export const BRANCH_PREFIX = 'branch:';

export type BranchEnvironment = `branch:${string}`;

/**
 * Where a space's documents live, read as git reads branches: the draft (`main`) is the trunk, each environment a branch
 * that publishing moves forward, and a `branch:<name>` one made to work on apart — carrying the design alone, merged into
 * the draft once approved.
 */
export type SpaceBranch = Environment | BranchEnvironment;

/**
 * A branch's name: lowercase words with one dash between each, 40 characters at most, as it reads in an address — its
 * preview's label is `<name>--b-<branch>-…`, which a `--` in the branch would make read two ways.
 */
export const BRANCH_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The longest a branch's name is. */
export const BRANCH_NAME_MOST = 40;

export const isBranchName = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= BRANCH_NAME_MOST && BRANCH_NAME.test(value);

export const isBranchEnvironment = (value: unknown): value is BranchEnvironment =>
  typeof value === 'string' && value.startsWith(BRANCH_PREFIX) && isBranchName(value.slice(BRANCH_PREFIX.length));

export const branchEnvironment = (name: string): BranchEnvironment => `branch:${name}`;

export const branchNameOf = (environment: BranchEnvironment): string => environment.slice(BRANCH_PREFIX.length);

/**
 * Where something is worked on, as people and agents say it: an environment and, apart from it, a branch of it (made
 * from `main`, today). `branch:<name>` is only where a branch's documents are kept — never said as an environment.
 */
export type WorkingPlace = { environment: Environment; branch?: string };

/** The place a documents' address names: a branch's is the branch, of `main`. */
export const workingPlaceOf = (documents: SpaceBranch): WorkingPlace =>
  isBranchEnvironment(documents) ? { environment: 'main', branch: branchNameOf(documents) } : { environment: documents };

/** Where a place's documents are kept: a branch's own, or the environment's. */
export const documentsOf = ({ environment, branch }: WorkingPlace): SpaceBranch =>
  branch === undefined ? environment : branchEnvironment(branch);

/**
 * What a builder says it works on with each write (`main`, or `branch:<name>`): on a branch, the platform takes only
 * what writes the branch's design, whatever the write names — the draft is never changed from inside a branch.
 */
export const WORKING_ENVIRONMENT_HEADER = 'x-plitzi-environment';

/** A branch as the builder lists it: its name, who made it and when, how many changes it holds, whether it was merged. */
/** One change made on a branch: when, by whom, and what it did, said as the Activity says it. */
export type BranchChange = {
  seq: number;
  /** Milliseconds. */
  at: number;
  by: { userId: number | null; name: string };
  summary: string;
};

/** How many of a branch's latest changes it lists: what its line shows. */
export const BRANCH_CHANGES_LISTED = 20;

export type BranchSummary = {
  name: string;
  environment: BranchEnvironment;
  createdBy: { userId: number | null; name: string };
  /** Milliseconds. */
  createdAt: number;
  /** Its latest change: what a review of it approves. 0 before its first. */
  seq: number;
  merged?: { at: number; by: string };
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
  /** `element:hero`, `selector:btn`: what a merge's choice names. */
  key: string;
  said: string;
};

/**
 * A branch against the draft: what it changes, said as the Activity says it; what it and the draft both changed since it
 * was made (`conflicts`, to choose between); and the other open branches that change some of the same (`overlaps`).
 */
export type BranchComparison = {
  lines: string[];
  conflicts: BranchConflict[];
  overlaps: { name: string; said: string[] }[];
  /** Whether a review approved the branch as it is now: what a merge waits for. */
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
};

/**
 * A branch an agent may work on: open — made, neither merged nor removed — and whether a review holds it read only
 * until its reviewers decide. What the MCP checks a `branch:<name>` against, and lists in its primer.
 */
export type OpenBranch = {
  name: string;
  environment: BranchEnvironment;
  underReview: boolean;
};

/** How a conflict is settled, at a merge or an update from the draft: the branch's version stays, or the draft's. */
export type MergeChoice = 'branch' | 'main';
