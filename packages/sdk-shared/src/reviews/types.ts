import type { CommentPerson } from '../comments';

/**
 * A version put to review before it is published: a snapshot — never the draft, which moves — so what is approved is
 * exactly what a domain will serve ("you approved production r4 on the 12th"). The space's people with the right to
 * publish approve, ask for changes or reject it; on an environment that asks for it, the client too, from a review link.
 */

/**
 * What a reviewer says of a version: it may go; it needs changes first (what, said in a note); or it is not to go as it
 * is — rejected, a note optional: it is reworked and asked again, or dropped (a branch removed).
 */
export type ReviewVerdict = 'approved' | 'changes-requested' | 'rejected';

export const REVIEW_VERDICTS: readonly ReviewVerdict[] = ['approved', 'changes-requested', 'rejected'];

export const isReviewVerdict = (value: unknown): value is ReviewVerdict =>
  REVIEW_VERDICTS.some(verdict => verdict === value);

/**
 * Where a review stands, read off its verdicts — each reviewer's latest counts: `rejected` while anyone's last word
 * rejects it, `changes-requested` while anyone's asks for changes, `approved` once the environment's approvals are in,
 * `open` until then; `withdrawn` by whoever asked for it.
 */
export type ReviewStatus = 'open' | 'approved' | 'changes-requested' | 'rejected' | 'withdrawn';

export const REVIEW_STATUSES: readonly ReviewStatus[] = [
  'open',
  'approved',
  'changes-requested',
  'rejected',
  'withdrawn'
];

export const isReviewStatus = (value: unknown): value is ReviewStatus =>
  REVIEW_STATUSES.some(status => status === value);

/** Who gave a verdict: a person of the team, or a client from a review link (`guest`, by the name they gave). */
export type ReviewerSaid = { userId: number | null; name: string; guest?: boolean };

export type ReviewVerdictEntry = { by: ReviewerSaid; verdict: ReviewVerdict; at: number; note?: string };

export type VersionReview = {
  id: string;
  /**
   * The version under review: a snapshot of an environment past the draft, or — with `branch` — a branch of the
   * environment it was made from, as it was at its change `revision`.
   */
  environment: string;
  /** A branch's review, by name. None, a snapshot's. */
  branch?: string;
  /** The snapshot's revision, or the branch's change. */
  revision: number;
  /** The snapshot's own description, as it was taken. */
  description?: string;
  note?: string;
  requestedBy: CommentPerson;
  /** Milliseconds. */
  requestedAt: number;
  /** Who was asked to look. Anyone with the right to publish may approve, asked or not. */
  reviewers: CommentPerson[];
  verdicts: ReviewVerdictEntry[];
  status: ReviewStatus;
  /** What the environment's policy still waits for, said: `1 approval of the team`, `the client's approval`. */
  waitingFor: string[];
};

/** How many approvals of the team publishing to an environment takes. */
export const REVIEW_APPROVALS = [0, 1, 2] as const;

export type ReviewApprovals = (typeof REVIEW_APPROVALS)[number];

export const isReviewApprovals = (value: unknown): value is ReviewApprovals =>
  REVIEW_APPROVALS.some(count => count === value);

/**
 * What publishing a version to an environment takes, set per environment by who manages the space: the team's approvals,
 * and the client's on top. None by default — publishing as it always was.
 */
export type ReviewPolicy = { environment: string; approvals: ReviewApprovals; client: boolean };

/** An element that differs between two versions: added, removed or changed, and the page, layout or component it is in. */
export type ComparedElement = {
  id: string;
  op: 'add' | 'remove' | 'update';
  label: string;
  /** The root it is drawn under: a page's, a layout's or a component's id, and its name. */
  rootId: string;
  rootName: string;
};

/**
 * Two versions of a space set side by side: what differs between them, element by element and said in lines (as the
 * Activity says a change), and where each is drawn — the draft at the space's own address, a snapshot at its preview
 * address — for the builder to frame them.
 */
export type VersionComparison = {
  elements: ComparedElement[];
  lines: string[];
  /** The classes, tokens, fonts or theme differ: what no single element shows. */
  styles: boolean;
  fromUrl: string;
  toUrl: string;
};

/**
 * Where a page of the draft stands toward an environment: as its latest approved version has it (`approved`), as the
 * version under review has it (`in-review`), or changed since (`draft`).
 */
export type PageReviewStatus = 'draft' | 'in-review' | 'approved';

/** Since a person last looked at the space: when, how many changes others made to its draft, and who. */
export type SinceLastLooked = { since: number | null; changes: number; by: string[] };

/**
 * What asking for a review did, for an agent: the review asked — of a snapshot, or a branch at its latest change — or
 * why not, in the words a person refused would read. An agent asks and reads; it never gives a verdict.
 */
export type ReviewRequestOutcome = { done: true; review: VersionReview } | { done: false; reason: string };
