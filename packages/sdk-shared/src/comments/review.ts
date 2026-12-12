import type { CommentContext, CommentThread } from './types';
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
export type ReviewState = {
  space: string;
  threads: CommentThread[];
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
  environment: string;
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
 * A review link as the team sees it: what it was called, who made it and when, and when a guest last used it. Its
 * token is shown once, as it is made — kept only as a hash — so a lost link is revoked and made again.
 */
export type ReviewLink = {
  id: string;
  label: string;
  createdBy: ChangeAuthor;
  createdAt: number;
  lastUsedAt?: number;
  /** The version put to review it asks the client to approve; none for a link to the draft. */
  reviewId?: string;
};

/** A review link just made: the link itself, and the address to hand the client — the only time it is shown. */
export type ReviewLinkMade = { link: ReviewLink; url: string };
