import { CombinedGraphQLErrors } from '@apollo/client/core';

import { isCommentPending } from '@plitzi/sdk-shared/comments';
import { STYLE_STATE_LABELS } from '@plitzi/sdk-shared/style';
import { frameScaleOf } from '@pmodules/Builder/helpers/canvasView';
import { agentTitle } from '@pmodules/Collaboration/CollaborationHelper';

import type { Element, Schema } from '@plitzi/sdk-shared';
import type {
  CommentContext,
  CommentMessage,
  CommentPerson,
  CommentStatus,
  CommentThread
} from '@plitzi/sdk-shared/comments';
import type { InboxItem } from '@plitzi/sdk-shared/notifications';

/** The threads with this one in its place — replaced by its id, or added — the latest touched first. */
export const withThread = (threads: CommentThread[], thread: CommentThread): CommentThread[] =>
  [thread, ...threads.filter(each => each.id !== thread.id)].sort((a, b) => b.updatedAt - a.updatedAt);

export const withoutThread = (threads: CommentThread[], threadId: string): CommentThread[] =>
  threads.filter(thread => thread.id !== threadId);

/** How many threads still wait on someone, by the element they are on: what a pin and the layers tree count. */
export const pendingByElement = (threads: readonly CommentThread[]): ReadonlyMap<string, number> => {
  const counts = new Map<string, number>();
  for (const thread of threads) {
    if (isCommentPending(thread.status)) {
      counts.set(thread.elementId, (counts.get(thread.elementId) ?? 0) + 1);
    }
  }

  return counts;
};

/**
 * The reader, as what waits on them is decided: who they are, and the threads whose mention of them they have not read
 * yet — the unread `mention` notices of their inbox, which opening the thread marks read.
 */
export type CommentViewer = { userId: number | null; unreadMentions: ReadonlySet<string> };

/** The threads of this space whose notice naming the reader is still unread. */
export const unreadMentionsOf = (items: readonly InboxItem[], spaceId: number): ReadonlySet<string> =>
  new Set(
    items.flatMap(item =>
      !item.read && item.kind === 'mention' && item.spaceId === spaceId && item.link.threadId
        ? [item.link.threadId]
        : []
    )
  );

/** How many messages name the reader: what grows when a thread mentions them live, before the inbox has the notice. */
export const mentionsOfViewer = (threads: readonly CommentThread[], userId: number | null): number =>
  userId === null
    ? 0
    : threads.reduce(
        (sum, thread) =>
          sum + thread.messages.filter(message => message.mentions?.some(person => person.userId === userId)).length,
        0
      );

/**
 * Whether a thread waits on the reader: assigned to them, or one they opened that was addressed — theirs to close,
 * what nudges feedback towards resolved instead of leaving it open for ever — until it is resolved; one naming them
 * only until they read it.
 */
export const isForViewer = (thread: CommentThread, { userId, unreadMentions }: CommentViewer): boolean =>
  userId !== null &&
  (thread.assignee?.userId === userId ||
    unreadMentions.has(thread.id) ||
    (thread.status === 'addressed' && thread.messages.at(0)?.author.userId === userId));

/** How many threads still wait on the reader: what the panel's Threads tab counts. */
export const waitingForViewer = (threads: readonly CommentThread[], viewer: CommentViewer): number =>
  threads.filter(thread => isCommentPending(thread.status) && isForViewer(thread, viewer)).length;

/** What the panel lists: the threads waiting on the reader, still waiting, resolved, or all of them. */
export type CommentsShown = 'mine' | 'pending' | 'resolved' | 'all';

export const COMMENTS_SHOWN: readonly { value: CommentsShown; label: string }[] = [
  { value: 'mine', label: 'For you' },
  { value: 'pending', label: 'Open' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'all', label: 'All' }
];

const isShown = (thread: CommentThread, shown: CommentsShown, viewer: CommentViewer): boolean => {
  switch (shown) {
    case 'mine':
      return isCommentPending(thread.status) && isForViewer(thread, viewer);
    case 'pending':
      return isCommentPending(thread.status);
    case 'resolved':
      return !isCommentPending(thread.status);
    case 'all':
      return true;
  }
};

/** The threads the panel lists, by what it shows and, when asked, the element selected. */
export const shownThreads = (
  threads: readonly CommentThread[],
  shown: CommentsShown,
  elementId: string | undefined,
  viewer: CommentViewer
): CommentThread[] =>
  threads.filter(
    thread => isShown(thread, shown, viewer) && (elementId === undefined || thread.elementId === elementId)
  );

/** A name being written after `@`, up to the caret: where its `@` is, and what is written of it so far. */
export type MentionAsked = { start: number; query: string };

/** The `@name` the caret is at the end of — none inside an address (`ana@example.com`) or past a space. */
export const mentionAsked = (text: string, caret: number): MentionAsked | undefined => {
  const before = text.slice(0, caret);
  const match = /(^|[^\p{L}\p{N}_.-])@([\p{L}\p{N}_.-]*)$/u.exec(before);

  return match ? { start: caret - match[2].length - 1, query: match[2] } : undefined;
};

/** Who a name being written may be: those it starts, then those it is in, a few. */
export const suggestedPeople = (people: readonly CommentPerson[], query: string, most = 6): CommentPerson[] => {
  const lower = query.toLowerCase();
  const starting = people.filter(person => person.name.toLowerCase().startsWith(lower));
  const containing = people.filter(
    person => !person.name.toLowerCase().startsWith(lower) && person.name.toLowerCase().includes(lower)
  );

  return [...starting, ...containing].slice(0, most);
};

/** The text with a name written in place of what was asked, and where the caret goes after it. */
export const withMention = (
  text: string,
  asked: MentionAsked,
  caret: number,
  name: string
): { text: string; caret: number } => {
  const inserted = `@${name} `;

  return {
    text: `${text.slice(0, asked.start)}${inserted}${text.slice(caret)}`,
    caret: asked.start + inserted.length
  };
};

/** A message's words, with each `@name` of someone it mentions apart: what is drawn highlighted. */
export type BodySegment = { text: string; person?: CommentPerson };

// `null` too: the builder's API answers a message that names nobody with `mentions: null`, as GraphQL does any list
// left out.
export const bodySegments = (body: string, mentions?: readonly CommentPerson[] | null): BodySegment[] => {
  if (!mentions || mentions.length === 0) {
    return [{ text: body }];
  }

  const names = [...mentions].sort((a, b) => b.name.length - a.name.length);
  const segments: BodySegment[] = [];
  const lower = body.toLowerCase();
  let from = 0;
  for (let at = lower.indexOf('@'); at !== -1; at = lower.indexOf('@', at + 1)) {
    if (at < from) {
      continue;
    }

    const person = names.find(each => {
      const end = at + 1 + each.name.length;

      return (
        lower.startsWith(each.name.toLowerCase(), at + 1) && (end === body.length || !/[\p{L}\p{N}_-]/u.test(body[end]))
      );
    });
    if (person) {
      if (at > from) {
        segments.push({ text: body.slice(from, at) });
      }

      const end = at + 1 + person.name.length;
      segments.push({ text: body.slice(at, end), person });
      from = end;
    }
  }

  if (from < body.length) {
    segments.push({ text: body.slice(from) });
  }

  return segments;
};

/** What undoing a thread's changes did, in a line: how many came back, how many went, and what stayed. */
export const revertedMessage = ({
  restored,
  removed,
  skipped,
  notUndone
}: {
  restored: string[];
  removed: string[];
  skipped: { id: string; why: string }[];
  notUndone: string[];
}): string =>
  [
    `Undone: ${String(restored.length)} restored` + (removed.length > 0 ? `, ${String(removed.length)} removed` : ''),
    skipped.length > 0 ? `${String(skipped.length)} could not be` : '',
    notUndone.length > 0 ? `not undone: ${notUndone.join(', ')}` : ''
  ]
    .filter(Boolean)
    .join(' · ');

/** The thread a link to the builder asks for (`?thread=<id>`), from a mention's or an assignment's mail. */
export const threadAsked = (search: string): string | undefined =>
  new URLSearchParams(search).get('thread') ?? undefined;

export const STATUS_LABEL: Record<CommentStatus, string> = {
  open: 'Open',
  'in-progress': 'In progress',
  addressed: 'Addressed',
  resolved: 'Resolved'
};

export const STATUS_TONE: Record<CommentStatus, string> = {
  open: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  'in-progress': 'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300',
  addressed: 'bg-primary-100 text-primary-700 dark:bg-primary-400/15 dark:text-primary-300',
  resolved: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
};

const BREAKPOINT_LABEL: Record<CommentContext['breakpoint'], string> = {
  desktop: 'Desktop',
  tablet: 'Tablet',
  mobile: 'Mobile'
};

/** Where the element was seen, in words: "Mobile · Hover · Dark". */
export const contextLabel = ({ breakpoint, state, theme }: CommentContext): string =>
  [
    BREAKPOINT_LABEL[breakpoint],
    state ? STYLE_STATE_LABELS[state] : '',
    theme ? `${theme[0].toUpperCase()}${theme.slice(1)}` : ''
  ]
    .filter(Boolean)
    .join(' · ');

/** The element a thread is on, wherever its tree is — none once it is gone from the space. */
export const elementOf = (schema: Pick<Schema, 'flat' | 'components'>, elementId: string): Element | undefined =>
  [schema.flat, ...Object.values(schema.components).map(component => component.flat)].find(tree =>
    Object.hasOwn(tree, elementId)
  )?.[elementId];

/** The server's own words for a comment it refused, read off its answer — none for anything else. */
export const refusalOf = (error: unknown): string | undefined =>
  CombinedGraphQLErrors.is(error) ? error.errors.at(0)?.message : undefined;

/** Which threads the canvas pins: every one waiting for work, the reader's own, or none. */
export type PinsMode = 'all' | 'mine' | 'off';

export const PINS_MODES: readonly { value: PinsMode; label: string }[] = [
  { value: 'all', label: 'All open' },
  { value: 'mine', label: 'For you' },
  { value: 'off', label: 'None' }
];

export const isPinsMode = (value: unknown): value is PinsMode => PINS_MODES.some(mode => mode.value === value);

/**
 * Whether a thread is pinned on the canvas: only one still asking for work — open, or taken on. One addressed waits for
 * a person to close it and is listed in the panel, never left on the page it was about.
 */
export const isPinned = (thread: CommentThread): boolean => thread.status === 'open' || thread.status === 'in-progress';

/** How long a thread may go untouched before its pin leaves the canvas — it stays in the panel. */
export type PinsQuiet = 'week' | 'twoWeeks' | 'month' | 'never';

const DAY_MS = 24 * 60 * 60 * 1000;

export const PINS_QUIET: readonly { value: PinsQuiet; label: string; ms: number }[] = [
  { value: 'week', label: '1 week', ms: 7 * DAY_MS },
  { value: 'twoWeeks', label: '2 weeks', ms: 14 * DAY_MS },
  { value: 'month', label: '1 month', ms: 30 * DAY_MS },
  { value: 'never', label: 'Never', ms: Number.POSITIVE_INFINITY }
];

export const isPinsQuiet = (value: unknown): value is PinsQuiet => PINS_QUIET.some(quiet => quiet.value === value);

/** How long a thread may go untouched before its pin leaves the canvas, in ms. */
export const quietMs = (quiet: PinsQuiet): number =>
  PINS_QUIET.find(each => each.value === quiet)?.ms ?? Number.POSITIVE_INFINITY;

/**
 * How many pinned threads each element holds, for what the canvas shows: by the reader's choice, and only the ones
 * touched within `quietAfterMs` — a thread nobody moved in weeks leaves the page, kept in the panel.
 */
export const pinsByElement = (
  threads: readonly CommentThread[],
  mode: PinsMode,
  viewer: CommentViewer,
  quietAfterMs = Number.POSITIVE_INFINITY,
  now = 0
): ReadonlyMap<string, number> => {
  const counts = new Map<string, number>();
  if (mode === 'off') {
    return counts;
  }

  for (const thread of threads) {
    const recent = now - thread.updatedAt <= quietAfterMs;
    if (isPinned(thread) && recent && (mode === 'all' || isForViewer(thread, viewer))) {
      counts.set(thread.elementId, (counts.get(thread.elementId) ?? 0) + 1);
    }
  }

  return counts;
};

/**
 * A pin where its elements are: how many threads wait there, and the top right corner it stands at in the canvas —
 * one element's, or several close together, gathered into one.
 */
export type PlacedPin = { elementIds: string[]; count: number; x: number; y: number };

/** How close two pins may stand before they are one: closer than a pin is wide, they would cover each other. */
export const PIN_GATHER_PX = 28;

/**
 * The pins gathered where they would overlap: each joins the first gathered pin within `radius` of it, which keeps
 * its place — so a page with many threads shows a handful of counted pins, never a heap of them.
 */
export const gatherPins = (pins: readonly PlacedPin[], radius = PIN_GATHER_PX): PlacedPin[] => {
  const gathered: PlacedPin[] = [];
  for (const pin of pins) {
    const near = gathered.find(each => Math.abs(each.x - pin.x) < radius && Math.abs(each.y - pin.y) < radius);
    if (near) {
      near.elementIds = [...near.elementIds, ...pin.elementIds];
      near.count += pin.count;
    } else {
      gathered.push({ ...pin, elementIds: [...pin.elementIds] });
    }
  }

  return gathered;
};

/** Whether two sets of pins stand the same: what keeps a measure that moved nothing from drawing again. */
export const samePlaces = (a: readonly PlacedPin[], b: readonly PlacedPin[]): boolean =>
  a.length === b.length &&
  a.every(
    (pin, index) =>
      pin.elementIds.join() === b[index].elementIds.join() &&
      pin.count === b[index].count &&
      pin.x === b[index].x &&
      pin.y === b[index].y
  );

/** Who wrote a message, as the canvas names a collaborator: an agent by its application and whom it wrote for. */
export const writerOf = ({ author, client, guest }: Pick<CommentMessage, 'author' | 'client' | 'guest'>): string =>
  client ? agentTitle(client, author.name) : guest ? `${author.name || 'A guest'} (guest)` : author.name || 'Someone';

/** Who set a thread's status last, as a message names its writer: an agent for the member it writes for. */
export const statusSetterOf = ({ statusBy, statusClient }: Pick<CommentThread, 'statusBy' | 'statusClient'>): string =>
  statusClient ? agentTitle(statusClient, statusBy?.name ?? '') : statusBy?.name || 'Someone';

/** How long a thread may sit addressed before the panel offers to close it: the work was done, nobody said so. */
export const ADDRESSED_STALE_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * The threads that look done and still wait: addressed over a week ago, or on an element no longer in the space — what
 * the panel offers to resolve at once, so feedback answered long ago does not pile up.
 */
export const doneLooking = (
  threads: readonly CommentThread[],
  now: number,
  exists: (elementId: string) => boolean
): { addressed: CommentThread[]; detached: CommentThread[] } => {
  const waiting = threads.filter(thread => isCommentPending(thread.status));

  return {
    addressed: waiting.filter(
      thread =>
        thread.status === 'addressed' &&
        exists(thread.elementId) &&
        now - (thread.statusAt ?? thread.updatedAt) > ADDRESSED_STALE_MS
    ),
    detached: waiting.filter(thread => !exists(thread.elementId))
  };
};

/** How far from an element's corner, and from the window's edges, the canvas's comment popover stands. */
const POPOVER_GAP = 8;

const POPOVER_SIZE = { width: 320, height: 360 };

/**
 * Where an element's comment popover stands on screen: beside the element's top right corner, the iframe's place added
 * (the element's box is the iframe's own, in the page's pixels), kept inside the window.
 */
export const popoverPlace = (
  frame: Pick<DOMRect, 'left' | 'top'>,
  element: Pick<DOMRect, 'right' | 'top' | 'left'>,
  window: { width: number; height: number },
  scale = 1
): { left: number; top: number } => {
  const right = frame.left + element.right * scale + POPOVER_GAP;
  const left =
    right + POPOVER_SIZE.width <= window.width - POPOVER_GAP
      ? right
      : Math.max(POPOVER_GAP, frame.left + element.left * scale - POPOVER_SIZE.width - POPOVER_GAP);
  const top = Math.min(
    Math.max(POPOVER_GAP, frame.top + element.top * scale),
    Math.max(POPOVER_GAP, window.height - POPOVER_SIZE.height - POPOVER_GAP)
  );

  return { left, top };
};

/** Where the popover of `elementId` stands now, measured off the canvas; none while the element is not drawn. */
export const placeOfPopover = (
  frame: HTMLIFrameElement | null,
  elementId: string,
  rootId: string
): { left: number; top: number } | undefined => {
  const dom = frame?.contentWindow?.document.querySelector<HTMLElement>(
    `[data-id="${CSS.escape(elementId)}"][data-root-id="${CSS.escape(rootId)}"]`
  );

  return frame && dom
    ? popoverPlace(
        frame.getBoundingClientRect(),
        dom.getBoundingClientRect(),
        { width: window.innerWidth, height: window.innerHeight },
        frameScaleOf(frame)
      )
    : undefined;
};

/** Threads under the page each is on, in the order they come — the list's sections. */
export const threadsByPage = (
  threads: readonly CommentThread[],
  pageName: (pageId: string) => string
): { pageId: string; name: string; threads: CommentThread[] }[] => {
  const sections = new Map<string, CommentThread[]>();
  for (const thread of threads) {
    // A sketch's page is no page of the space: its threads are a section of their own, said as a sketch's.
    const key = thread.sketchId ? `sketch:${thread.sketchId}:${thread.pageId}` : thread.pageId;
    sections.set(key, [...(sections.get(key) ?? []), thread]);
  }

  return [...sections].map(([key, listed]) => ({
    pageId: key,
    name: listed[0].sketchId ? 'A sketch’s page' : pageName(key),
    threads: listed
  }));
};

/** What a thread's row says of it: the latest message, cut to a line. */
export const lastSaid = (thread: CommentThread): { who: string; body: string; at: number } | undefined => {
  const last = thread.messages.at(-1);
  if (!last) {
    return undefined;
  }

  const who = last.client ? `${last.client} for ${last.author.name || 'a member'}` : last.author.name || 'Someone';

  return { who, body: last.body.length > 90 ? `${last.body.slice(0, 90)}…` : last.body, at: last.at };
};

/** The Comments panel's tabs: the threads, the links a client comments from, how the comments show and are kept. */
export type CommentsView = 'threads' | 'links' | 'settings';

export const COMMENTS_VIEWS: readonly { id: CommentsView; label: string; icon: string }[] = [
  { id: 'threads', label: 'Threads', icon: 'fa-regular fa-comments' },
  { id: 'links', label: 'Review links', icon: 'fa-solid fa-link' },
  { id: 'settings', label: 'Settings', icon: 'fa-solid fa-gear' }
];

/** Who wrote a message, as one letter in a circle — or none, for an agent or a guest, drawn with their icon. */
export const initialOf = (name: string): string => name.trim().charAt(0).toUpperCase() || '?';

/** Where the listed threads come from: every one, the team's alone, or those on one review link (its id). */
export type CommentsSource = 'all' | 'team' | (string & {});

/** Whether a thread comes from where the list is narrowed to: a review link's, or none for the team's. */
export const isFromSource = (thread: CommentThread, source: CommentsSource): boolean =>
  source === 'all' ? true : source === 'team' ? thread.linkId === undefined : thread.linkId === source;

/** What waits on a person in the space's threads: the open ones given to them, and the open ones naming them. */
export const personLoad = (
  threads: readonly CommentThread[],
  userId: number | null
): { assigned: number; mentioned: number } => {
  const pending = threads.filter(thread => isCommentPending(thread.status));

  return {
    assigned: pending.filter(thread => userId !== null && thread.assignee?.userId === userId).length,
    mentioned: pending.filter(
      thread =>
        userId !== null && thread.messages.some(message => message.mentions?.some(person => person.userId === userId))
    ).length
  };
};

/** A mention's card's width, and how far it stands from what opened it and the window's edges. */
const MENTION_CARD_WIDTH = 224;

const MENTION_GAP = 6;

/** Where a mention's card opens: under the mention, its left edge on it, kept inside the window. */
export const mentionCardPlace = (
  mention: Pick<DOMRect, 'left' | 'bottom'>,
  windowWidth: number
): { top: number; left: number } => ({
  top: mention.bottom + MENTION_GAP,
  left: Math.max(MENTION_GAP, Math.min(mention.left, windowWidth - MENTION_CARD_WIDTH - MENTION_GAP))
});

/** How far a pin keeps from the canvas' right edge and top: what its shape needs to be whole. */
const PIN_EDGE = 20;

const PIN_TOP = 18;

/**
 * Where an element's pin stands: its top right corner — kept inside the canvas while the element is in view, so the
 * pin of an element as wide as the page (the page itself) is never cut at the edge, and stays at the top as the page
 * scrolls under it. An element scrolled out of view keeps its corner, out of view with it.
 */
export const pinCorner = (box: {
  x: number;
  y: number;
  width: number;
  height: number;
  scrollX: number;
  scrollY: number;
  innerWidth: number;
}): { x: number; y: number } => {
  const right = Math.min(box.x + box.width, box.scrollX + box.innerWidth - PIN_EDGE);
  const inView = box.y + box.height > box.scrollY + PIN_TOP;

  return { x: right, y: inView ? Math.max(box.y, box.scrollY + PIN_TOP) : box.y };
};
