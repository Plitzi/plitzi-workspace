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
};

/** One thread of feedback, pinned to an element of a page, as everyone reading the space sees it. */
export type CommentThread = {
  id: string;
  elementId: string;
  /** The page (or layout, or component) the element is in, when the thread was opened. */
  pageId: string;
  context: CommentContext;
  status: CommentStatus;
  /** The first is what opened the thread; the rest, its replies, oldest first. */
  messages: CommentMessage[];
  createdAt: number;
  updatedAt: number;
  /** Who set its status last, and when: who resolved it, reopened it, or took it on. */
  statusBy?: ChangeAuthor;
  statusAt?: number;
};

/** The longest message a thread keeps: feedback, never a document. */
export const COMMENT_BODY_MAX = 4000;

/** The most messages one thread keeps: a conversation that long is a new thread's. */
export const COMMENT_MESSAGES_MAX = 500;

export const isCommentState = (value: unknown): value is CommentState => STYLE_STATES.some(state => state === value);
