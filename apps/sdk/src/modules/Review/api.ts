import { isCommentThread, REVIEW_GUEST_HEADER, REVIEW_PATH } from '@plitzi/sdk-shared/comments';
import { isRecord } from '@plitzi/sdk-shared/helpers';

import type { CommentContext, CommentThread, ReviewGuest, ReviewPage, ReviewState } from '@plitzi/sdk-shared/comments';

/** An answer of the review link: what was asked, or the words the server said it with. */
export type ReviewAnswer<T> = { ok: true; value: T } | { ok: false; error: string };

const said = (data: unknown, status: number): string =>
  isRecord(data) && typeof data.error === 'string'
    ? data.error
    : `The review is not available right now (${String(status)}).`;

const guestOf = (value: unknown): ReviewGuest | undefined =>
  isRecord(value) && typeof value.id === 'string' && typeof value.name === 'string'
    ? { id: value.id, name: value.name }
    : undefined;

const pageOf = (value: unknown): ReviewPage[] =>
  isRecord(value) && typeof value.id === 'string' && typeof value.name === 'string'
    ? [{ id: value.id, name: value.name, ...(typeof value.path === 'string' ? { path: value.path } : {}) }]
    : [];

/** A link's state, checked thread by thread: an answer from a server of another version included. */
const stateOf = (data: unknown): ReviewState | undefined => {
  if (!isRecord(data) || typeof data.space !== 'string' || !Array.isArray(data.threads)) {
    return undefined;
  }

  const threads = data.threads.filter(isCommentThread);
  const guest = guestOf(data.guest);
  const pages = Array.isArray(data.pages) ? data.pages.flatMap(pageOf) : [];
  const elements = isRecord(data.elements)
    ? Object.fromEntries(
        Object.entries(data.elements).filter((entry): entry is [string, string] => typeof entry[1] === 'string')
      )
    : {};

  return { space: data.space, threads, pages, elements, ...(guest ? { guest } : {}) };
};

/** The review link's calls, on the host the page is on — the token in each, the guest's in its header once named. */
export const reviewApi = (token: string, guestToken: () => string | undefined) => {
  const call = async <T>(
    path: string,
    init: RequestInit,
    read: (data: unknown) => T | undefined
  ): Promise<ReviewAnswer<T>> => {
    const guest = guestToken();
    try {
      const response = await fetch(`${REVIEW_PATH}${path}`, {
        ...init,
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json', ...(guest ? { [REVIEW_GUEST_HEADER]: guest } : {}) }
      });
      const data: unknown = await response.json().catch(() => undefined);
      const value = response.ok ? read(data) : undefined;

      return value === undefined ? { ok: false, error: said(data, response.status) } : { ok: true, value };
    } catch {
      return { ok: false, error: 'The review could not be reached: check your connection, then try again.' };
    }
  };
  const threadOf = (data: unknown): CommentThread | undefined =>
    isRecord(data) && isCommentThread(data.thread) ? data.thread : undefined;
  const post = (body: Record<string, unknown>) => ({ method: 'POST', body: JSON.stringify({ token, ...body }) });

  return {
    state: () => call<ReviewState>(`/state?token=${encodeURIComponent(token)}`, { method: 'GET' }, stateOf),
    name: (name: string) =>
      call<{ guest: ReviewGuest; guestToken: string }>('/guests', post({ name }), data => {
        const guest = isRecord(data) ? guestOf(data.guest) : undefined;

        return guest && isRecord(data) && typeof data.guestToken === 'string'
          ? { guest, guestToken: data.guestToken }
          : undefined;
      }),
    open: (elementId: string, context: CommentContext, body: string) =>
      call<CommentThread>('/threads', post({ elementId, context, body }), threadOf),
    reply: (threadId: string, body: string) => call<CommentThread>('/replies', post({ threadId, body }), threadOf),
    forget: () =>
      call<{ forgotten: boolean }>('/forget', post({}), data =>
        isRecord(data) && typeof data.forgotten === 'boolean' ? { forgotten: data.forgotten } : undefined
      )
  };
};

export type ReviewApi = ReturnType<typeof reviewApi>;
