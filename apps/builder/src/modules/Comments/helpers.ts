import { CombinedGraphQLErrors } from '@apollo/client/core';

import { isCommentPending } from '@plitzi/sdk-shared/comments';
import { STYLE_STATE_LABELS } from '@plitzi/sdk-shared/style';
import { agentTitle } from '@pmodules/Collaboration/CollaborationHelper';

import type { Element, Schema } from '@plitzi/sdk-shared';
import type {
  CommentContext,
  CommentMessage,
  CommentPerson,
  CommentStatus,
  CommentThread
} from '@plitzi/sdk-shared/comments';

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

/** Whether a thread is the reader's to answer: assigned to them, or naming them in a message. */
export const isForViewer = (thread: CommentThread, viewerId: number | null): boolean =>
  viewerId !== null &&
  (thread.assignee?.userId === viewerId ||
    thread.messages.some(message => message.mentions?.some(person => person.userId === viewerId)));

/** How many threads still wait on the reader: what the header's comment button counts. */
export const waitingForViewer = (threads: readonly CommentThread[], viewerId: number | null): number =>
  threads.filter(thread => isCommentPending(thread.status) && isForViewer(thread, viewerId)).length;

/** What the panel lists: the threads waiting on the reader, still waiting, resolved, or all of them. */
export type CommentsShown = 'mine' | 'pending' | 'resolved' | 'all';

export const COMMENTS_SHOWN: readonly { value: CommentsShown; label: string }[] = [
  { value: 'mine', label: 'For you' },
  { value: 'pending', label: 'Open' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'all', label: 'All' }
];

const isShown = (thread: CommentThread, shown: CommentsShown, viewerId: number | null): boolean => {
  switch (shown) {
    case 'mine':
      return isCommentPending(thread.status) && isForViewer(thread, viewerId);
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
  elementId?: string,
  viewerId: number | null = null
): CommentThread[] =>
  threads.filter(
    thread => isShown(thread, shown, viewerId) && (elementId === undefined || thread.elementId === elementId)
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
    `Undone: ${String(restored.length)} given back` +
      (removed.length > 0 ? `, ${String(removed.length)} taken out` : ''),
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

/** A pin where its element is: how many threads wait there, and the element's top right corner in the canvas. */
export type PlacedPin = { elementId: string; count: number; x: number; y: number };

/** Whether two sets of pins stand the same: what keeps a measure that moved nothing from drawing again. */
export const samePlaces = (a: readonly PlacedPin[], b: readonly PlacedPin[]): boolean =>
  a.length === b.length &&
  a.every(
    (pin, index) =>
      pin.elementId === b[index].elementId &&
      pin.count === b[index].count &&
      pin.x === b[index].x &&
      pin.y === b[index].y
  );

/** Who wrote a message, as the canvas names a collaborator: an agent by its application and whom it wrote for. */
export const writerOf = ({ author, client, guest }: Pick<CommentMessage, 'author' | 'client' | 'guest'>): string =>
  client ? agentTitle(client, author.name) : guest ? `${author.name || 'A guest'} (guest)` : author.name || 'Someone';
