import type { CommentContext } from './types';
import type { ChangeAuthor } from '../history/types';

/**
 * A review link: the space's draft opened with `?plitzi-review=<token>`, where a client — a guest, without an account —
 * reads the threads shared with them and comments on an element. The page loads the SDK's review overlay, which asks
 * the host it is on, under `REVIEW_PATH`.
 *
 *   GET  /_plitzi/review/state?token=…        → ReviewState      (the guest, when `x-plitzi-guest` names one)
 *   POST /_plitzi/review/guests   { token, name }                                 → { guest, guestToken }
 *   POST /_plitzi/review/threads  { token, elementId, context, body }            → { thread }
 *   POST /_plitzi/review/replies  { token, threadId, body }                       → { thread }
 *   POST /_plitzi/review/forget   { token }                                       → { forgotten }  (the guest's name)
 *
 * A write names its guest by the `x-plitzi-guest` header — the token `guests` answered, kept in the browser — and a
 * refusal answers `{ error }` in words, with 401 for a link that is no longer one and 429 for too much at once.
 */
export const REVIEW_PARAM = 'plitzi-review';

export const REVIEW_PATH = '/_plitzi/review';

export const REVIEW_GUEST_HEADER = 'x-plitzi-guest';

/** The longest name a guest gives: what a thread says they are. */
export const REVIEW_GUEST_NAME_MAX = 60;

/** Who a guest is, as their messages name them. */
export type ReviewGuest = { id: string; name: string };

/** What a review link opens: the space by name, the threads shared with the client, and the guest, once named. */
/** A message as a review link's guest reads it: who wrote it, by name — an agent by its application — what, and when. */
export type ReviewMessage = { id: string; author: string; client?: string; guest?: true; body: string; at: number };

/**
 * A thread as a review link's guest reads it: what it is on, whether it is open or the team resolved it, and the
 * messages the client may read — never the team's internal notes, who it is given to, how the team moves it along, nor
 * anybody's id.
 */
export type ReviewThread = {
  id: string;
  elementId: string;
  pageId: string;
  status: 'open' | 'resolved';
  createdAt: number;
  messages: ReviewMessage[];
};

/** A page a review link's threads are on: its name, and its address on the site — none for one with parameters. */
export type ReviewPage = { id: string; name: string; path?: string };

export type ReviewState = {
  space: string;
  threads: ReviewThread[];
  /** The pages the threads are on, for the guest to go to one: by id, named, with their addresses. */
  pages: ReviewPage[];
  /** What each thread's element is called on the canvas, by its id: what the guest reads a thread is about. */
  elements: Record<string, string>;
  guest?: ReviewGuest;
  /**
   * The version a link asks the client to approve: which, where its review stands, and what this guest said of it
   * last — none on a link to the draft.
   */
  version?: ReviewVersionAsked;
};

/** A version put to the client's approval on a review link. */
export type ReviewVersionAsked = {
  reviewId: string;
  /** The snapshot's environment — `main` for a branch's, which is made from it. */
  environment: string;
  /** The branch put to review, by name: none for a snapshot's. */
  branch?: string;
  revision: number;
  description?: string;
  status: 'open' | 'approved' | 'changes-requested' | 'rejected' | 'withdrawn';
  verdict?: 'approved' | 'changes-requested' | 'rejected';
};

/** A new thread a guest opens on an element of the page they are on. */
export type ReviewThreadAsked = { token: string; elementId: string; context: CommentContext; body: string };

/** The token of a review link, read off a page's address — none on a page opened without one. */
export const reviewTokenOf = (search: string): string | undefined => {
  const token = new URLSearchParams(search).get(REVIEW_PARAM)?.trim();

  return token ? token : undefined;
};

/** A guest's name as they gave it, checked: trimmed, never empty, never longer than a thread keeps. */
export const readGuestName = (name: unknown): { ok: true; value: string } | { ok: false; error: string } => {
  const text = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : '';
  if (!text) {
    return { ok: false, error: 'name is how your comments are signed: write your name.' };
  }

  if (text.length > REVIEW_GUEST_NAME_MAX) {
    return { ok: false, error: `name is ${String(REVIEW_GUEST_NAME_MAX)} characters at most.` };
  }

  return { ok: true, value: text };
};

/**
 * A review link as the team sees it: what it was called, who made it and when, when a guest last used it, the address
 * to hand the client — signed from the link, so it is copied again whenever it is needed, and opens nothing once
 * revoked — and what is on it: the threads its client sees, and their messages.
 */
export type ReviewLink = {
  id: string;
  label: string;
  createdBy: ChangeAuthor;
  createdAt: number;
  lastUsedAt?: number;
  /** The version put to review it asks the client to approve; none for a link to the draft or to a branch as it is. */
  reviewId?: string;
  /**
   * The branch it opens, by name — as it is now, or the branch put to review: its client comments on the branch, and
   * the threads are the branch's. None for a link to the draft or to a snapshot.
   */
  branch?: string;
  url: string;
  /** The threads on this link: the ones its client opened, and the team's shared with it. */
  threads: number;
  /** Every message of those threads. */
  messages: number;
};

/**
 * A review link revoked: whether the space had it, and what became of its threads — deleted when asked, or kept for
 * the team, no client seeing them any more.
 */
export type ReviewLinkRevoked = { revoked: boolean; threadsDeleted: number; threadsKept: number };
