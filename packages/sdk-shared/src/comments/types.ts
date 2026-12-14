import { STYLE_STATES } from '../style/styleStates';

import type { ChangeAuthor } from '../history/types';
import type { DisplayMode } from '../types';

/**
 * Where a thread stands: `open` waiting for someone · `in-progress` someone (a person or an agent) is on it ·
 * `addressed` its author's ask was answered and waits for a person to close it · `resolved` closed.
 */
export type CommentStatus = 'open' | 'in-progress' | 'addressed' | 'resolved';

export const COMMENT_STATUSES: readonly CommentStatus[] = ['open', 'in-progress', 'addressed', 'resolved'];

export const isCommentStatus = (value: unknown): value is CommentStatus =>
  COMMENT_STATUSES.some(status => status === value);

/** A thread still waiting on someone: everything but resolved. What a pin counts and the panel lists first. */
export const isCommentPending = (status: CommentStatus): boolean => status !== 'resolved';

export type CommentState = (typeof STYLE_STATES)[number];

/**
 * What the element looked like when it was commented on: "the button looks wrong" almost always depends on one of
 * these, and opening the thread shows the element that way again.
 */
export type CommentContext = {
  breakpoint: DisplayMode;
  /** The state the element was seen in, when not its resting one: `hover`, `focus`… */
  state?: CommentState;
  theme?: 'light' | 'dark';
};

/**
 * Who reads a thread: `team` those who reach the space — the default, an agency's own discussion — or `shared` the
 * client too, on a review link. A thread a guest opens is always shared.
 */
export type CommentVisibility = 'team' | 'shared';

export const COMMENT_VISIBILITIES: readonly CommentVisibility[] = ['team', 'shared'];

export const isCommentVisibility = (value: unknown): value is CommentVisibility =>
  COMMENT_VISIBILITIES.some(visibility => visibility === value);

/**
 * Whether what a guest wrote may be acted on: `pending` until someone of the team approves it — an agent does not see
 * the thread till then — and `approved` after. A thread no guest wrote in has none.
 */
export type CommentApproval = 'pending' | 'approved';

/**
 * A thing done to a thread, as the activity says it: `opened` · `replied` · `status` set · `assigned` / `unassigned` ·
 * `visibility` set · `approved` for agents · `reverted` what was done for it undone · `settled` resolved by the platform,
 * addressed long ago and touched by nobody since · `deleted` taken out whole.
 */
export type CommentEventKind =
  | 'opened'
  | 'replied'
  | 'status'
  | 'assigned'
  | 'unassigned'
  | 'visibility'
  | 'approved'
  | 'reverted'
  | 'settled'
  | 'deleted';

/** A person of the space, as a comment names them: who a message mentions, who a thread is assigned to. */
export type CommentPerson = { userId: number; name: string };

export type CommentMessage = {
  id: string;
  /** The person who wrote it, or the member an agent wrote it for. */
  author: ChangeAuthor;
  /** The application an agent wrote it through (`Claude`); absent for a person's own. */
  client?: string;
  /** Milliseconds. */
  at: number;
  body: string;
  /** Milliseconds, when its author changed it after sending it. */
  editedAt?: number;
  /** The people it names with `@`, each once, read off its body against who could reach the space when it was sent. */
  mentions?: CommentPerson[];
  /** Written by a guest on a review link: `author` is the name they gave, and no member of the space. */
  guest?: true;
  /**
   * An internal note of the team on a thread shared with a client: read by the team alone, never on the review link.
   * A guest's own words are never one.
   */
  internal?: true;
};

/** One thread of feedback, pinned to an element of a page, as everyone reading the space sees it. */
export type CommentThread = {
  id: string;
  elementId: string;
  /** The page (or layout, or component) the element is in, when the thread was opened. */
  pageId: string;
  /**
   * The sketch the thread is pinned in (RFC 0022): then `pageId` is the sketch's page and `elementId` a layer or an
   * object of it. Deleting the page or the sketch deletes the thread.
   */
  sketchId?: string;
  context: CommentContext;
  status: CommentStatus;
  /** The first is what opened the thread; the rest, its replies, oldest first. */
  messages: CommentMessage[];
  createdAt: number;
  updatedAt: number;
  /** Who set its status last, and when: who resolved it, reopened it, or took it on. */
  statusBy?: ChangeAuthor;
  statusAt?: number;
  /** The agent that set its status, writing for `statusBy` — as a message's `client`. None for a person. */
  statusClient?: string;
  /** Who is to answer it: a person who reaches the space — an agent works it for the member it acts for. */
  assignee?: CommentPerson;
  /** Who assigned it last, and when. */
  assignedBy?: ChangeAuthor;
  assignedAt?: number;
  visibility: CommentVisibility;
  /**
   * The review link a shared thread is on: the one client who sees it — opened from that link, or shared with it by the
   * team. Present exactly when `visibility` is `shared`.
   */
  linkId?: string;
  /** For a thread a guest wrote in: whether it waits for the team before an agent may act on it. */
  approval?: CommentApproval;
  /** Who approved it last, and when. */
  approvedBy?: ChangeAuthor;
  approvedAt?: number;
  /**
   * How many saves changed its element after it was written, read off the space's history: the feedback may be about
   * something no longer there, as a review comment on code changed since is outdated. Absent when none did.
   */
  changesSince?: number;
  /** How many saves were made for it (`threadId`): what undoing its changes goes back through. Absent when none. */
  changesMade?: number;
};

/** A message written: the thread it left, and the words after `@` that named nobody who reaches the space. */
export type CommentWrite = { thread: CommentThread; unmatched: string[] };

/**
 * How long a thread may stay addressed, touched by nobody, before it is resolved for the team: the work was done and
 * nobody closed it. It can be reopened, and the activity says it was settled so.
 */
export const COMMENT_SETTLE_AFTER_DAYS = 30;

/**
 * How many days a thread done with — resolved, or a guest's never approved — is kept untouched before it is deleted:
 * what keeps a space's comments, and the database, from piling up. A space picks one; a month when it picks none.
 */
export const COMMENT_DELETE_AFTER_DAYS = [7, 14, 30] as const;

export type CommentDeleteAfterDays = (typeof COMMENT_DELETE_AFTER_DAYS)[number];

export const COMMENT_DELETE_AFTER_DEFAULT: CommentDeleteAfterDays = 30;

export const isCommentDeleteAfterDays = (value: unknown): value is CommentDeleteAfterDays =>
  COMMENT_DELETE_AFTER_DAYS.some(days => days === value);

/** A space's comment settings, as its Comments panel sets them. */
export type CommentSettings = { deleteAfterDays: CommentDeleteAfterDays };

/** The longest message a thread keeps: feedback, never a document. */
export const COMMENT_BODY_MAX = 4000;

/** The most messages one thread keeps: a conversation that long is a new thread's. */
export const COMMENT_MESSAGES_MAX = 500;

export const isCommentState = (value: unknown): value is CommentState => STYLE_STATES.some(state => state === value);
