import type { CommentEventKind, CommentPerson, CommentStatus, CommentVisibility } from '../comments/types';
import type { ChangeAuthor, ChangeDocument, ChangeOrigin, ChangeStep, InheritedChanges } from '../history/types';

/**
 * What happened on a space, as an agent or a person following it reads it: the draft changed, a version went out, an
 * action failed. One vocabulary for the three surfaces that read it — the MCP's `plitzi_activity`, the CLI's
 * `plitzi space activity` and the platform's `GET /spaces/:spaceId/activity` — so none of them describes it again.
 *
 * Each kind is read off a record the platform already keeps — the change history, the space's log, the action runs —
 * so the activity is never a second copy that could disagree with them.
 */

/** The draft — or the branch read (`branch`) — changed: one save, by whoever made it, through whichever channel. */
export type ChangeActivity = {
  kind: 'change';
  /** Milliseconds, UTC. */
  at: number;
  /**
   * Its place in the change history it was made in: the draft's, where `plitzi://changes/main/{seq}` reads it whole, or
   * the branch's.
   */
  seq: number;
  /** Made on this branch (of `main`): a branch's activity was read. None, the draft's. */
  branch?: string;
  document: ChangeDocument;
  author: ChangeAuthor;
  origin: ChangeOrigin;
  /** The MCP client's name, or the builder tab's instance id. */
  client?: string;
  /** Why it was made, in a line, as its author said it — an agent, what the person asked it for. */
  reason?: string;
  /** The comment thread it was made to answer. */
  threadId?: string;
  /** Undone or redone in the builder. */
  step?: ChangeStep;
  /** One line per thing it did, as the builder's history says it. */
  summary: string;
  /** What it touched, by id — elements, selectors, tokens, files — at most {@link ACTIVITY_TOUCHED_MAX}. */
  touched: string[];
  /** How many more it touched than `touched` lists. */
  moreTouched?: number;
  /**
   * A merge's: what the branch brought, change by change, by whoever made each there — its latest
   * {@link ACTIVITY_INHERITED_MAX}, each by its first line; the builder's history has them all.
   */
  inherits?: InheritedChanges;
};

/** A version of the space went out: published to an environment, its flags published, or deployed. */
export type PublishActivity = {
  kind: 'publish';
  at: number;
  author: ChangeAuthor;
  /** `publish` — a version or its flags — or `deployment`, to a CDN. */
  what: 'publish' | 'deployment';
  environment?: string;
  /** The space's log line, as the builder's activity shows it. */
  message: string;
  /** Why it went out, in a line, as whoever published it said it. */
  reason?: string;
};

/** A server action did not complete, or a call to one was refused. A run that completed is not news. */
export type ActionActivity = {
  kind: 'action';
  at: number;
  actionId: string;
  trigger: string;
  /** `refused`, or how a run that did not complete ended. */
  status: string;
  environment?: string;
  /** The run, for `GET /spaces/:spaceId/actions/runs/:runId`. Absent on a refusal. */
  runId?: string;
  /** Why it failed, or the refusal's detail — redacted before it was recorded. */
  error?: string;
  /** Why it was refused. */
  reason?: string;
};

/**
 * Who may reach the space changed: someone was given it, had their role in it changed or taken away, was invited to it
 * or joined it, or a team was given it or had it taken away — as the workspace's audit log keeps it.
 */
export type AccessActivity = {
  kind: 'access';
  at: number;
  /** Who did it: the person who gave, changed or took the access — or who joined. */
  author: ChangeAuthor;
  /** What was done, as the audit log names it: `space.guest.add`, `team.space.grant`… */
  action: string;
  /** To whom: a person's email, or a team's name. */
  target: string;
  /** The role it gave, when it gave one. */
  role?: string;
  /** The line a person reads: who did what to whom. */
  message: string;
};

/** Feedback on the design: a thread opened on an element, a reply to one, or its status set — by a person or an agent. */
export type CommentActivity = {
  kind: 'comment';
  at: number;
  /** Who wrote it, or the member an agent wrote it for. */
  author: ChangeAuthor;
  /** The application an agent wrote it through (`Claude`). */
  client?: string;
  /** What was done to the thread. */
  event: CommentEventKind;
  threadId: string;
  elementId: string;
  /** The thread's status, as this left it. */
  status: CommentStatus;
  /** What it said, cut to a line — none for a status set. */
  excerpt?: string;
  /** Whom the message named with `@`. */
  mentions?: CommentPerson[];
  /** Who the thread was assigned to, for `assigned`. */
  assignee?: CommentPerson;
  /** What the thread was left as, for `visibility`. */
  visibility?: CommentVisibility;
  /** Written by a guest on a review link: `author` is the name they gave. */
  guest?: true;
  /** The line a person reads: who said what where. */
  message: string;
};

/** What was done to a branch: made from the draft, brought up to it, merged into it, or removed. */
export type BranchEvent = 'created' | 'updated' | 'merged' | 'removed';

export const BRANCH_EVENTS: readonly BranchEvent[] = ['created', 'updated', 'merged', 'removed'];

/** A branch's life, as the space's log keeps it — kept after the branch is gone. */
export type BranchActivity = {
  kind: 'branch';
  at: number;
  /** Who did it, or the member an agent did it for. */
  author: ChangeAuthor;
  event: BranchEvent;
  branch: string;
  /** The line a person reads: who did what to which branch. */
  message: string;
};

/** What was done to a version's review: asked for, a verdict given on it, or withdrawn. */
export type ReviewEvent = 'requested' | 'approved' | 'changes-requested' | 'rejected' | 'withdrawn';

export const REVIEW_EVENTS: readonly ReviewEvent[] = [
  'requested',
  'approved',
  'changes-requested',
  'rejected',
  'withdrawn'
];

/** A version's review, as the space's log keeps it: who asked or decided, of which version. */
export type ReviewActivity = {
  kind: 'review';
  at: number;
  /** Who did it — a client on a review link by the name they gave. */
  author: ChangeAuthor;
  event: ReviewEvent;
  reviewId: string;
  /** The version's environment: a snapshot of it, or — with `branch` — the environment the branch was made from. */
  environment: string;
  /** A branch's review, by name: the branch as it was at its change `revision`. None, a snapshot. */
  branch?: string;
  /** The snapshot's revision, or the branch's change. */
  revision: number;
  /** The line a person reads: who did what to which version, and their note. */
  message: string;
};

/**
 * What happened to a sketch, read off the sketch's own records — never a log of its own: a sketch made or
 * deleted, a page made, changed since it was last looked at (who changed it last, never each operation), converted into
 * the space, or deleted. A deleted one leaves this line alone, under its title.
 */
export type SketchEvent =
  'sketch-made' | 'sketch-deleted' | 'page-made' | 'page-changed' | 'page-converted' | 'page-deleted';

export const SKETCH_EVENTS: readonly SketchEvent[] = [
  'sketch-made',
  'sketch-deleted',
  'page-made',
  'page-changed',
  'page-converted',
  'page-deleted'
];

export type SketchActivity = {
  kind: 'sketch';
  at: number;
  /** Who did it, or the member an agent did it for. */
  author: ChangeAuthor;
  /** The application an agent did it through (`Claude`). */
  client?: string;
  event: SketchEvent;
  sketchId: string;
  pageId?: string;
  /** The sketch's or the page's title, as it was. */
  title: string;
  /** The page of the space a converted page became. */
  spacePageId?: string;
  /** The line a person reads: who did what to which sketch or page. */
  message: string;
};

export type SpaceActivity =
  | ChangeActivity
  | PublishActivity
  | ActionActivity
  | AccessActivity
  | CommentActivity
  | BranchActivity
  | ReviewActivity
  | SketchActivity;

export type SpaceActivityKind = SpaceActivity['kind'];

export const SPACE_ACTIVITY_KINDS: readonly SpaceActivityKind[] = [
  'change',
  'publish',
  'action',
  'access',
  'comment',
  'branch',
  'review',
  'sketch'
];

/**
 * Which of the activity to read; nothing said, all of it. What only a change carries — `origin`, `entityId` — reads
 * changes alone, and `userId` what that person did: their changes, publishes, comments and the access they gave, never
 * an action's failure, which nobody did. A cursor is read with the filter it was given out for.
 */
export type SpaceActivityFilter = {
  kinds?: SpaceActivityKind[];
  /** Only what this person did, or an agent did for them. */
  userId?: number;
  /** Only changes made through this channel. */
  origin?: ChangeOrigin;
  /** Only changes that touched this element, selector, token or file. */
  entityId?: string;
  /** Only what happened at or after this time, in milliseconds. */
  since?: number;
  /**
   * An open branch (of `main`), by name: its changes and its comment threads are read instead of the draft's — what one
   * working on the branch follows. What is the space's whole — versions out, branches' lives, reviews, actions, access,
   * sketches — is read either way. A cursor holds the branch it was given out for.
   */
  branch?: string;
};

/** What to read: everything after a cursor, waiting for it when there is nothing yet. */
export type SpaceActivityQuery = SpaceActivityFilter & {
  /**
   * The `cursor` of the last page read. Left out: the latest activity, and the cursor to follow it from — never a
   * wait, since there is nothing yet to wait after.
   */
  after?: string;
  /** How long to wait for something when nothing is there yet, in seconds, up to {@link ACTIVITY_WAIT_MAX_SECONDS}. */
  wait?: number;
  /** At most this many, up to {@link ACTIVITY_LIMIT_MAX}. */
  limit?: number;
  /** Include the reader's own changes: those made by the same person through the channel it reads from. */
  mine?: boolean;
};

/** Who reads, so their own writes can be told apart: the person, and the channel their writes are recorded under. */
export type ActivityReader = { userId?: number; origin: ChangeOrigin };

/** A page of activity, oldest first. */
export type SpaceActivityPage = {
  activity: SpaceActivity[];
  /** Pass as `after` to read what comes next. It moves past what was left out too. */
  cursor: string;
  /** More was there than one page holds: read again at once. */
  more: boolean;
  /** How long it waited before answering, in milliseconds: 0 when something was already there. */
  waitedMs: number;
  /** The reader's own changes it left out (`mine` includes them), so leaving them out is never silent. */
  skippedMine: number;
};

/** Long enough to be worth a call, short enough for every client and gateway in between: most cut a request at 60 s. */
export const ACTIVITY_WAIT_MAX_SECONDS = 50;

export const ACTIVITY_WAIT_DEFAULT_SECONDS = 45;

export const ACTIVITY_LIMIT_DEFAULT = 20;

export const ACTIVITY_LIMIT_MAX = 100;

export const ACTIVITY_TOUCHED_MAX = 20;

export const ACTIVITY_INHERITED_MAX = 20;
