import { createContext } from 'react';

import type { CommentContext, CommentStatus, CommentThread } from '@plitzi/sdk-shared/comments';

/** A thread or element the panel was asked to bring forward: each request is answered, the same one again too. */
export type CommentsFocus = { threadId?: string; elementId?: string; count: number };

export type CommentsContextValue = {
  /** The space's threads, the latest touched first. */
  threads: CommentThread[];
  /** Who reads them: what tells their own messages apart, the ones they may change. */
  viewerId: number | null;
  loading: boolean;
  failed: boolean;
  /** How many threads still wait on someone, by element. */
  pending: ReadonlyMap<string, number>;
  pinsShown: boolean;
  setPinsShown: (shown: boolean) => void;
  focus?: CommentsFocus;
  /** Brings a thread forward in the panel, or the threads of an element. */
  focusOn: (target: { threadId?: string; elementId?: string }) => void;
  /** Each write answers whether it was made; a refusal is said to the person in the server's words. */
  open: (elementId: string, context: CommentContext, body: string) => Promise<boolean>;
  reply: (threadId: string, body: string) => Promise<boolean>;
  setStatus: (threadId: string, status: CommentStatus) => Promise<boolean>;
  edit: (threadId: string, messageId: string, body: string) => Promise<boolean>;
  remove: (threadId: string, messageId: string) => Promise<boolean>;
};

const nothing = () => Promise.resolve(false);

const CommentsContext = createContext<CommentsContextValue>({
  threads: [],
  viewerId: null,
  loading: false,
  failed: false,
  pending: new Map(),
  pinsShown: true,
  setPinsShown: () => undefined,
  focusOn: () => undefined,
  open: nothing,
  reply: nothing,
  setStatus: nothing,
  edit: nothing,
  remove: nothing
});
CommentsContext.displayName = 'CommentsContext';

export default CommentsContext;
