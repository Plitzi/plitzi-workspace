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

/** The place a documents' key names: a branch's is the branch, of `main`. */
export const workingPlaceOf = (documents: DocumentsKey): WorkingPlace =>
  isBranchDocumentsKey(documents)
    ? { environment: 'main', branch: branchNameOf(documents) }
    : { environment: documents };

/** Where a place's documents are kept: a branch's own, or the environment's. */
export const documentsOf = ({ environment, branch }: WorkingPlace): DocumentsKey =>
  branch === undefined ? environment : branchDocumentsKey(branch);

/**
 * The documents a builder works on, said with each write (`main`, or a branch's `branch:<name>`): on a branch, the
 * platform takes only what writes the branch's design, whatever the write names — the draft is never changed from
 * inside a branch.
 */
export const WORKING_DOCUMENTS_HEADER = 'x-plitzi-documents';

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
  environment: BranchDocumentsKey;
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
  environment: BranchDocumentsKey;
  underReview: boolean;
};

/** How a conflict is settled, at a merge or an update from the draft: the branch's version stays, or the draft's. */
export type MergeChoice = 'branch' | 'main';
