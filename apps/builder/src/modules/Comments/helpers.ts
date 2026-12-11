import { CombinedGraphQLErrors } from '@apollo/client/core';

import { isCommentPending } from '@plitzi/sdk-shared/comments';
import { STYLE_STATE_LABELS } from '@plitzi/sdk-shared/style';
import { agentTitle } from '@pmodules/Collaboration/CollaborationHelper';

import type { Element, Schema } from '@plitzi/sdk-shared';
import type { CommentContext, CommentMessage, CommentStatus, CommentThread } from '@plitzi/sdk-shared/comments';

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

/** What the panel lists: the threads still waiting, the resolved ones, or all of them. */
export type CommentsShown = 'pending' | 'resolved' | 'all';

export const COMMENTS_SHOWN: readonly { value: CommentsShown; label: string }[] = [
  { value: 'pending', label: 'Open' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'all', label: 'All' }
];

/** The threads the panel lists, by what it shows and, when asked, the element selected. */
export const shownThreads = (
  threads: readonly CommentThread[],
  shown: CommentsShown,
  elementId?: string
): CommentThread[] =>
  threads.filter(
    thread =>
      (shown === 'all' || (shown === 'pending') === isCommentPending(thread.status)) &&
      (elementId === undefined || thread.elementId === elementId)
  );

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
export const writerOf = ({ author, client }: Pick<CommentMessage, 'author' | 'client'>): string =>
  client ? agentTitle(client, author.name) : author.name || 'Someone';
