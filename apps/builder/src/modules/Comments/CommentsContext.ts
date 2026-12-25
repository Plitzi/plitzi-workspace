import { createContext } from 'react';

import type { CommentViewer, PinsMode, PinsQuiet } from './helpers';
import type {
  CommentContext,
  CommentDeleteAfterDays,
  CommentPerson,
  CommentSettings,
  CommentStatus,
  CommentThread,
  CommentVisibility,
  ReviewLink
} from '@plitzi/sdk-shared/comments';
import type { TSpaceComments } from '@plitzi/sdk-shared/network';

/**
 * A thread, an element or the elements a gathered pin stands for, that the panel was asked to bring forward: each request
 * is answered, the same one again too.
 */
export type CommentsFocus = { threadId?: string; elementId?: string; elementIds?: string[]; count: number };

/** A client link asked for: to what — a branch, or the draft — counted, so the same one asked again is heard again. */
export type CommentsShare = { branch?: string; count: number };

export type CommentsContextValue = {
  /** The space's threads, the latest touched first. */
  threads: CommentThread[];
  /** Who reads them: what tells their own messages apart, the ones they may change. */
  viewerId: number | null;
  /** The reader as what waits on them is decided (`isForViewer`): who they are, and the mentions they have not read. */
  viewer: CommentViewer;
  /** Who a message may mention and a thread be assigned to: everyone who reaches the space. */
  people: CommentPerson[];
  /** How many threads still wait on the reader: assigned to them, addressed for them to close, or naming them unread. */
  waitingForYou: number;
  loading: boolean;
  failed: boolean;
  /** How many threads still wait on someone, by element. */
  pending: ReadonlyMap<string, number>;
  /** How many threads the canvas pins on each element, by what the reader chose to see there. */
  pins: ReadonlyMap<string, number>;
  pinsMode: PinsMode;
  setPinsMode: (mode: PinsMode) => void;
  /** How long a thread may go untouched before its pin leaves the canvas. */
  pinsQuiet: PinsQuiet;
  setPinsQuiet: (quiet: PinsQuiet) => void;
  focus?: CommentsFocus;
  /** Brings a thread forward in the panel, or the threads of an element. */
  focusOn: (target: { threadId?: string; elementId?: string; elementIds?: string[] }) => void;
  /** A client link asked for, from outside the panel — a branch's card: what it opens (a branch, or the draft). */
  share?: CommentsShare;
  /** Opens the panel's review links on a link to make for `branch` — the draft when none — said in one place. */
  shareLink: (branch?: string) => void;
  /** Each write answers whether it was made; a refusal is said to the person in the server's words. */
  /** A thread on an element of the space — or, `sketch`, on a layer or an object of a sketch's page. */
  open: (
    elementId: string,
    context: CommentContext,
    body: string,
    sketch?: { sketchId: string; pageId: string }
  ) => Promise<boolean>;
  /** A reply — on a thread shared with a client, an internal note of the team when `internal`. */
  reply: (threadId: string, body: string, internal?: boolean) => Promise<boolean>;
  setStatus: (threadId: string, status: CommentStatus) => Promise<boolean>;
  /**
   * A sketch page's open threads moved onto the elements it became, once made a page of the space: how many moved, or
   * `undefined` when refused (said).
   */
  followSketchPage: (page: {
    sketchId: string;
    pageId: string;
    spacePageId: string;
    elements: Record<string, string>;
  }) => Promise<number | undefined>;
  edit: (threadId: string, messageId: string, body: string) => Promise<boolean>;
  remove: (threadId: string, messageId: string) => Promise<boolean>;
  /** The thread given to a person who reaches the space, or to nobody (`null`). */
  assign: (threadId: string, userId: number | null) => Promise<boolean>;
  /** The thread kept for the team, or shared with the client of one review link (`linkId`). */
  setVisibility: (
    threadId: string,
    visibility: CommentVisibility,
    linkId?: string,
    internal?: readonly string[]
  ) => Promise<boolean>;
  /** A message of the team on a shared thread made an internal note, or one its client reads. */
  setMessageInternal: (threadId: string, messageId: string, internal: boolean) => Promise<boolean>;
  /** The space's review links, each with its address and what is on it: read as the builder opens, and on asking. */
  links: ReviewLink[];
  /** The links could not be read: none is known, which is not that there are none. */
  linksFailed: boolean;
  refreshLinks: () => void;
  /** A review link made for a client: the link, or none when refused (said to the person). */
  /** A review link for a client: to the draft, or to a branch (`branch`, by name) — its threads that branch's. */
  makeLink: (label: string, branch?: string) => Promise<ReviewLink | undefined>;
  /** A review link revoked, its threads kept for the team or deleted with it: whether it was. */
  revokeLink: (id: string, deleteThreads: boolean) => Promise<boolean>;
  /** What a guest wrote, approved for an agent to act on. */
  approve: (threadId: string) => Promise<boolean>;
  /** A thread as the server left it, put in its place: what a write made elsewhere answers. */
  replaceThread: (thread: CommentThread) => void;
  /** Whether the space's plans let the team write comments: read always, written when they do. */
  writable: boolean;
  /** What the space's plans give of the team's tools, once read. */
  plan?: TSpaceComments['plan'];
  settings: CommentSettings;
  /**
   * Whether the reader may moderate the space's comments (`spaceComments`): delete a whole thread, approve what a guest
   * wrote, set how long done ones are kept.
   */
  canModerate: boolean;
  /** A whole thread deleted, by who may moderate the comments. */
  deleteThread: (threadId: string) => Promise<boolean>;
  setDeleteAfter: (days: CommentDeleteAfterDays) => Promise<boolean>;
  /** The element whose threads are open on the canvas, beside it — quick to read and answer, as a design tool does. */
  popover?: string;
  openPopover: (elementId: string) => void;
  closePopover: () => void;
};

const nothing = () => Promise.resolve(false);

const CommentsContext = createContext<CommentsContextValue>({
  threads: [],
  viewerId: null,
  viewer: { userId: null, unreadMentions: new Set() },
  people: [],
  waitingForYou: 0,
  loading: false,
  failed: false,
  pending: new Map(),
  pins: new Map(),
  pinsMode: 'all',
  setPinsMode: () => undefined,
  pinsQuiet: 'twoWeeks',
  setPinsQuiet: () => undefined,
  focusOn: () => undefined,
  shareLink: () => undefined,
  open: nothing,
  reply: nothing,
  setStatus: nothing,
  followSketchPage: () => Promise.resolve(undefined),
  edit: nothing,
  remove: nothing,
  assign: nothing,
  setVisibility: nothing,
  setMessageInternal: nothing,
  links: [],
  linksFailed: false,
  refreshLinks: () => undefined,
  makeLink: () => Promise.resolve(undefined),
  revokeLink: nothing,
  approve: nothing,
  replaceThread: () => undefined,
  writable: true,
  settings: { deleteAfterDays: 30 },
  canModerate: false,
  deleteThread: nothing,
  setDeleteAfter: nothing,
  openPopover: () => undefined,
  closePopover: () => undefined
});
CommentsContext.displayName = 'CommentsContext';

export default CommentsContext;
