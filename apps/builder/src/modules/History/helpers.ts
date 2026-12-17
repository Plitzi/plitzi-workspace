import { CombinedGraphQLErrors } from '@apollo/client/core';

import { isRecord } from '@plitzi/sdk-shared/helpers';
import { describeChange, fieldChanges, uniqueLines } from '@plitzi/sdk-shared/history';
import { agentTitle } from '@pmodules/Collaboration/CollaborationHelper';

import type {
  AccessActivity,
  ActionActivity,
  BranchActivity,
  CommentActivity,
  PublishActivity,
  ReviewActivity,
  SketchActivity,
  SpaceActivityFilter,
  SpaceActivityKind
} from '@plitzi/sdk-shared/activity';
import type {
  ChangeAction,
  ChangeAuthor,
  ChangeEntry,
  ChangeKind,
  ChangeLine,
  ChangeOrigin,
  ChangeStep
} from '@plitzi/sdk-shared/history';
import type {
  TActivityChange,
  TSnapshotMarker,
  TSpaceActivityItem,
  TSpaceRestoreElementMutation
} from '@plitzi/sdk-shared/network';

export type ChangeRecord = TActivityChange;

/** What the activity says besides a change: a version that went out, an action that failed, an access given or taken. */
export type ActivityEvent =
  | PublishActivity
  | ActionActivity
  | AccessActivity
  | CommentActivity
  | BranchActivity
  | ReviewActivity
  | SketchActivity;

/** Saves close enough together to read as one piece of work. A guess to revisit against real sessions (RFC 0003). */
export const GROUP_WINDOW_MS = 60_000;

/** Consecutive saves by the same author from the same place: one request, or a burst of editing. */
export type ChangeGroup = { key: string; changes: ChangeRecord[] };

const sameHands = (a: ChangeRecord, b: ChangeRecord): boolean =>
  a.origin === b.origin && a.author.userId === b.author.userId && a.client === b.client && a.step === b.step;

/**
 * The timeline as a person reads it: a builder save per keystroke is noise, so consecutive saves by the same author from
 * the same place are one row when they came from one request, or followed each other within {@link GROUP_WINDOW_MS}.
 * `changes` arrives newest first and stays that way.
 */
export const groupChanges = (changes: ChangeRecord[]): ChangeGroup[] => {
  const groups: ChangeGroup[] = [];
  for (const change of changes) {
    const current = groups.at(-1);
    const previous = current?.changes.at(-1);
    if (
      current &&
      previous &&
      sameHands(previous, change) &&
      (previous.batch === change.batch || previous.at - change.at <= GROUP_WINDOW_MS)
    ) {
      current.changes.push(change);
    } else {
      groups.push({ key: String(change.seq), changes: [change] });
    }
  }

  return groups;
};

/** A row of the activity before the revisions are placed on it: a group of saves, or something else that happened. */
export type ActivityRow = { type: 'group'; group: ChangeGroup } | { type: 'event'; event: ActivityEvent };

export type TimelineRow = ActivityRow | { type: 'snapshot'; snapshot: TSnapshotMarker };

/**
 * The activity as rows, newest first: saves grouped as {@link groupChanges} does, never across a publish or a failure
 * between them — what went out, went out between those saves.
 */
export const activityRows = (items: TSpaceActivityItem[]): ActivityRow[] => {
  const rows: ActivityRow[] = [];
  let saves: ChangeRecord[] = [];
  const flush = () => {
    rows.push(...groupChanges(saves).map(group => ({ type: 'group' as const, group })));
    saves = [];
  };

  for (const item of items) {
    if (item.kind === 'change') {
      saves.push(item);
    } else {
      flush();
      rows.push({ type: 'event', event: item });
    }
  }

  flush();

  return rows;
};

/**
 * Whether a revision was published after a row: after a change by the change it reaches when that is known, by date
 * otherwise — and after anything else by date.
 */
const publishedAfter = (snapshot: TSnapshotMarker, row: ActivityRow): boolean => {
  if (row.type === 'event') {
    return snapshot.publishedAt >= row.event.at;
  }

  const change = row.group.changes[0];

  return snapshot.upToSeq !== null ? snapshot.upToSeq >= change.seq : snapshot.publishedAt >= change.at;
};

/**
 * Each published revision drawn right above the last change it includes — so what sits below a marker is in that
 * revision, and what sits above is not. A revision older than everything loaded waits for the page that reaches it,
 * unless the timeline is over.
 */
export const placeSnapshots = (
  activity: ActivityRow[],
  snapshots: TSnapshotMarker[],
  complete: boolean
): TimelineRow[] => {
  // A snapshot marks where it falls among the activity: with none — a filter that matches nothing — it marks nothing,
  // and the list is empty rather than a row of markers alone.
  if (activity.length === 0) {
    return [];
  }

  const pending = [...snapshots].sort((a, b) => b.publishedAt - a.publishedAt);
  const rows: TimelineRow[] = [];
  for (const row of activity) {
    while (pending.length > 0 && publishedAfter(pending[0], row)) {
      rows.push({ type: 'snapshot', snapshot: pending[0] });
      pending.shift();
    }

    rows.push(row);
  }

  if (complete) {
    rows.push(...pending.map(snapshot => ({ type: 'snapshot' as const, snapshot })));
  }

  return rows;
};

const MAX_VALUE_LENGTH = 120;

/** A value as one short line: long ones are cut, since the diff is for spotting a change, not for reading a document. */
export const formatValue = (value: unknown): string => {
  if (value === undefined) {
    return 'undefined';
  }

  const text = JSON.stringify(value);

  return text.length > MAX_VALUE_LENGTH ? `${text.slice(0, MAX_VALUE_LENGTH)}…` : text;
};

export const ORIGIN_LABEL: Record<ChangeOrigin, string> = {
  builder: 'Builder',
  mcp: 'Agent',
  cli: 'CLI',
  autofix: 'Autofix',
  api: 'API',
  system: 'System'
};

// Each a tint of its own, in both themes: the panel's own grounds (`bg-ui-raised`) read as no pill at all in dark.
export const ORIGIN_TONE: Record<ChangeOrigin, string> = {
  builder: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  mcp: 'bg-primary-100 text-primary-700 dark:bg-primary-400/15 dark:text-primary-300',
  cli: 'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300',
  autofix: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  api: 'bg-gray-200 text-gray-800 dark:bg-zinc-700 dark:text-zinc-100',
  system: 'bg-gray-100 text-gray-600 dark:bg-zinc-800 dark:text-zinc-300'
};

/** Each action in its own colour and shape, so a folded row is scanned by its icons before its words. */
export const ACTION_TONE: Record<ChangeAction, string> = {
  add: 'text-emerald-600 dark:text-emerald-400',
  remove: 'text-red-600 dark:text-red-400',
  move: 'text-primary-600 dark:text-primary-300',
  update: 'text-sky-600 dark:text-sky-400',
  reorder: 'text-amber-600 dark:text-amber-400'
};

export const ACTION_ICON: Record<ChangeAction, string> = {
  add: 'fa-solid fa-plus',
  remove: 'fa-solid fa-minus',
  move: 'fa-solid fa-right-left',
  update: 'fa-solid fa-pen',
  reorder: 'fa-solid fa-arrow-down-up-across-line'
};

export const MUTED = 'text-ui-fg-subtle';

const TIME = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** When, in the reader's own time zone: this is a person looking back at their day, not a log line. */
export const formatTime = (at: number): string => TIME.format(new Date(at));

const CLOCK = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' });

/** Just the time of day, for a save listed under a row that already says the date. */
export const formatClock = (at: number): string => CLOCK.format(new Date(at));

/**
 * Who, as a timeline says it: an agent by its application and whom it works for — as the canvas and the header name it
 * — a person by their name, or the kind of writer when no person was behind it. A builder change's `client` is a tab's
 * id, which names nobody.
 */
export const authorLabel = (change: Pick<ChangeRecord, 'author' | 'origin' | 'client'>): string => {
  if (change.origin === 'mcp' && change.client) {
    return agentTitle(change.client, change.author.name);
  }

  return change.author.name || ORIGIN_LABEL[change.origin];
};

export const ORIGIN_FILTERS: ('' | ChangeOrigin)[] = ['', 'builder', 'mcp', 'cli', 'autofix'];

/** The kinds the panel narrows to, each a chip: everything, or one kind. */
export const KIND_FILTERS: readonly { value: '' | SpaceActivityKind; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'change', label: 'Changes' },
  { value: 'publish', label: 'Published' },
  { value: 'action', label: 'Failures' },
  { value: 'access', label: 'Access' },
  { value: 'comment', label: 'Comments' },
  { value: 'branch', label: 'Branches' },
  { value: 'review', label: 'Reviews' },
  { value: 'sketch', label: 'Sketches' }
];

/**
 * The people the activity read so far names, by name, each once: who the person filter offers. Read off the activity,
 * since the builder has no list of a space's members to offer instead.
 */
export const peopleOf = (items: TSpaceActivityItem[], known: ChangeAuthor[] = []): ChangeAuthor[] => {
  const people = new Map(known.map(person => [person.userId, person]));
  for (const item of items) {
    if (item.kind !== 'action' && item.author.userId !== null && item.author.name) {
      people.set(item.author.userId, item.author);
    }
  }

  return [...people.values()].sort((a, b) => a.name.localeCompare(b.name));
};

/**
 * What an empty panel says under its title: why a filter found nothing when it is one that reads changes alone beside a
 * kind that is not a change, what to try otherwise, and what will appear when nothing is filtered.
 */
export const emptyDescription = (filter: SpaceActivityFilter): string => {
  const changesOnly = filter.origin !== undefined || filter.entityId !== undefined;
  const otherKind = filter.kinds?.some(kind => kind !== 'change') ?? false;
  if (changesOnly && otherKind) {
    return 'Made by and the selected element narrow to changes alone: choose Changes or All.';
  }

  if (Object.keys(filter).length > 0) {
    return 'Nothing recorded matches them: widen a filter to see more.';
  }

  return 'Every change saved from now on appears here, with what is published, the branches, the reviews and what fails.';
};

/**
 * A failure in its warning, an access in its shield, a deployment its cloud, a publish its rocket: what each row is,
 * read before its words.
 */
export const eventIcon = (event: ActivityEvent): string => {
  switch (event.kind) {
    case 'action':
      return 'fa-solid fa-triangle-exclamation';
    case 'access':
      return 'fa-solid fa-user-shield';
    case 'comment':
      return 'fa-regular fa-comment';
    case 'publish':
      return event.what === 'deployment' ? 'fa-solid fa-cloud-arrow-up' : 'fa-solid fa-rocket';
    case 'branch':
      return event.event === 'merged' ? 'fa-solid fa-code-merge' : 'fa-solid fa-code-branch';
    case 'review':
      return event.event === 'rejected'
        ? 'fa-solid fa-circle-xmark'
        : event.event === 'approved'
          ? 'fa-solid fa-circle-check'
          : 'fa-solid fa-clipboard-check';
    case 'sketch':
      return 'fa-solid fa-pen-ruler';
  }
};

/** A version that went out or an action that failed, as its row says it. */
export const eventLabel = (event: ActivityEvent): string => {
  if (event.kind !== 'action') {
    return event.message;
  }

  const where = event.environment && event.environment !== 'main' ? ` on ${event.environment}` : '';
  const why = event.error ?? event.reason;

  return `Action ${event.actionId} ${event.status === 'refused' ? 'was refused' : event.status}${where}${why ? `: ${why}` : ''}`;
};

/** A choice of the "made by" filter: an origin, or no filter at all. */
export const originFilterLabel = (origin: '' | ChangeOrigin): string => (origin ? ORIGIN_LABEL[origin] : 'Anyone');

export const KIND_LABEL: Record<ChangeKind, string> = {
  element: 'Element',
  component: 'Component',
  folder: 'Folder',
  variable: 'Variable',
  flag: 'Feature flag',
  setting: 'Setting',
  selector: 'Class',
  globalStyle: 'Global style',
  idStyle: 'Id style',
  token: 'Token',
  font: 'Font',
  keyframes: 'Keyframes',
  file: 'Function file'
};

/** Why a row of saves was made, each reason once, as its author said it — an agent, what the person asked it for. */
export const groupReasons = (group: ChangeGroup): string[] => [
  ...new Set(group.changes.flatMap(change => (change.reason ? [change.reason] : [])))
];

/** What a row of saves did, each thing on its own line and said once — ten keystrokes in one text are one line. */
export const groupLines = (group: ChangeGroup) =>
  uniqueLines(group.changes.flatMap(change => describeChange(change.entries)));

/** How many lines a folded row shows before it says how many more there are. */
export const FOLDED_LINES = 5;

/**
 * Fields that are the tree rather than the element: a parent's list of children, a child's parent and root. They are
 * said by the lines about adds, removals and moves, so the detail leaves them out — or a page would read as changed
 * every time something is added to it.
 */
const TREE_PATHS = new Set(['definition.items', 'definition.parentId', 'definition.rootId']);

/** What the detail of an entry shows: the fields that changed, less the tree. */
export const detailOf = (entry: ChangeEntry) =>
  entry.op === 'update' ? fieldChanges(entry.before, entry.after).filter(({ path }) => !TREE_PATHS.has(path)) : [];

/**
 * The entries a save's detail lists: what was edited in more than its place in the tree. An add, a removal or a move is
 * already its line, and the line is the link to the element.
 */
export const detailedEntries = (entries: ChangeEntry[]): ChangeEntry[] =>
  entries.filter(entry => detailOf(entry).length > 0);

/** A published revision, as its marker names it, and how far into the timeline it reaches. */
export const snapshotLabel = ({ revision, environment, description, upToSeq }: TSnapshotMarker): string =>
  [
    `Revision ${revision}`,
    environment !== 'main' ? environment : '',
    description ? `“${description}”` : '',
    upToSeq !== null ? `includes up to #${upToSeq}` : 'published before this history'
  ]
    .filter(Boolean)
    .join(' · ');

/** The changes a row covers, by number: `#50`, or `#48–50` for several saves. */
export const groupRange = (group: ChangeGroup): string => {
  const newest = group.changes[0].seq;
  const oldest = group.changes[group.changes.length - 1].seq;

  return oldest === newest ? `#${newest}` : `#${oldest}–${newest}`;
};

const eventKey = (event: ActivityEvent): string => {
  switch (event.kind) {
    case 'action':
      return `action-${event.runId ?? event.actionId}-${String(event.at)}`;
    case 'access':
      return `access-${String(event.at)}-${event.action}-${event.target}`;
    case 'comment':
      return `comment-${event.threadId}-${event.event}-${String(event.at)}`;
    case 'publish':
      return `publish-${String(event.at)}-${event.message}`;
    case 'branch':
      return `branch-${event.branch}-${event.event}-${String(event.at)}`;
    case 'review':
      return `review-${event.reviewId}-${event.event}-${String(event.at)}`;
    case 'sketch':
      return `sketch-${event.sketchId}-${event.pageId ?? ''}-${event.event}-${String(event.at)}`;
  }
};

export const rowKey = (row: TimelineRow): string => {
  switch (row.type) {
    case 'group':
      return `change-${row.group.key}`;
    case 'snapshot':
      return `snapshot-${row.snapshot.environment}-${row.snapshot.revision}`;
    case 'event':
      return eventKey(row.event);
  }
};

/**
 * The elements a save can give back as they were before it: each one it changed or removed — never one it added, a
 * page, a layout or a component's root, nor any of a save too large to keep its values.
 */
export const restorableIds = (change: ChangeRecord): Set<string> =>
  new Set(
    change.truncated
      ? []
      : change.entries.flatMap(entry =>
          entry.kind === 'element' &&
          entry.op !== 'add' &&
          isRecord(entry.before) &&
          isRecord(entry.before.definition) &&
          typeof entry.before.definition.parentId === 'string'
            ? [entry.id]
            : []
        )
  );

/** A restore the server refused: why, in its words, and the ancestors it would bring back when that is why. */
export type RestoreRefusal = { reason: string; message: string; missing: string[] };

/** The server's refusal of a restore, read off the error it answered with — none for anything else. */
export const restoreRefusalOf = (error: unknown): RestoreRefusal | undefined => {
  if (!CombinedGraphQLErrors.is(error)) {
    return undefined;
  }

  const first = error.errors.at(0);
  const extensions: unknown = first?.extensions;
  if (!first || !isRecord(extensions) || typeof extensions.reason !== 'string') {
    return undefined;
  }

  const missing = Array.isArray(extensions.missing)
    ? extensions.missing.filter((id): id is string => typeof id === 'string')
    : [];

  return { reason: extensions.reason, message: first.message, missing };
};

/** What a restore did, in a line: what came back, and what it left out and why. */
export const restoredMessage = (
  elementId: string,
  { updated, restored, skipped }: Pick<TSpaceRestoreElementMutation, 'updated' | 'restored' | 'skipped'>
): string => {
  const others = restored.filter(id => id !== elementId);
  const done =
    updated.length > 0 || others.length === 0
      ? `“${elementId}” is as it was before that change.`
      : `“${elementId}” is back, with ${others.map(id => `“${id}”`).join(', ')}.`;
  const left = skipped.map(({ id, why }) => `“${id}” was left out: ${why}.`);

  return [done, ...left].join(' ');
};

/** The lines of a save that offer a restore: the first one about each element it can give back. */
export const offeredRestores = (change: ChangeRecord, lines: ChangeLine[]): Set<number> => {
  const restorable = restorableIds(change);
  const offered = new Set<string>();
  const indexes = new Set<number>();
  for (const [index, line] of lines.entries()) {
    if (line.elementId !== undefined && restorable.has(line.elementId) && !offered.has(line.elementId)) {
      offered.add(line.elementId);
      indexes.add(index);
    }
  }

  return indexes;
};

/** The comment threads a row of saves was made to answer, each once. */
export const groupThreads = (group: ChangeGroup): string[] => [
  ...new Set(group.changes.flatMap(change => (change.threadId ? [change.threadId] : [])))
];

/** What a rollback of the draft did, in a line: where it went back to, how many changes, and what it left. */
export const rolledBackMessage = (
  label: string,
  { undone, notUndone }: { undone: number; notUndone: string[] }
): string =>
  [
    `Draft rolled back to ${label}` +
      (undone > 0 ? `: ${String(undone)} ${undone === 1 ? 'change' : 'changes'} taken back` : ''),
    notUndone.length > 0 ? `not taken back: ${notUndone.join(', ')}` : ''
  ]
    .filter(Boolean)
    .join(' · ');

/** What a step through the history is called on its row: an undo, a redo, or a rollback of the draft. */
export const STEP_LABEL: Record<ChangeStep, { label: string; icon: string; title: string }> = {
  undo: { label: 'Undo', icon: 'fa-solid fa-rotate-left', title: 'A step back through their own edits in the builder' },
  redo: {
    label: 'Redo',
    icon: 'fa-solid fa-rotate-right',
    title: 'A step forth through their own edits in the builder'
  },
  rollback: {
    label: 'Rollback',
    icon: 'fa-solid fa-clock-rotate-left',
    title: 'The draft rolled back to an earlier point of its history, or a snapshot'
  }
};
