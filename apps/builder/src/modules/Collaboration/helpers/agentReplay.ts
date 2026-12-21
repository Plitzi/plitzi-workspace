import { deepEqual } from '@plitzi/sdk-shared/helpers';
import { resolveLayoutChain } from '@plitzi/sdk-shared/schema';

import type { Element, Schema } from '@plitzi/sdk-shared';

/** One moment of an agent's change played on the canvas: the document as it then is, and what the agent is on. */
export type ReplayStep = { schema: Schema; focus: { id: string; rootId: string } };

/** At most this many moments in one change: past it, the elements arrive a few at a time, never one by one for long. */
export const MAX_REPLAY_STEPS = 160;

/**
 * How long a moment lasts, and a whole change at least and at most: a big change — a whole page written at once — is
 * watched being built piece by piece, not shown in the blink two seconds and a half made of it, and never takes more
 * than a few seconds more than that; a small one still takes as long as it always did.
 */
export const REPLAY_MOMENT_MS = 90;
export const REPLAY_TOTAL_MS = { min: 2400, max: 14_000 } as const;
export const REPLAY_STEP_MS = { min: 60, max: 260 } as const;

/** How long the agent's cursor stays on the last thing it changed before it goes. */
export const CURSOR_LINGERS_MS = 1500;

/** Whether the person asked the system for less motion: an agent's change is then applied at once, never played. */
export const prefersReducedMotion = (): boolean => {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
};

/**
 * How long each layer or element of an agent's change takes to arrive, as the person sets it beside "Watch it build":
 * `auto` paces the change by its size (below), a number of milliseconds is each one's, however big the change.
 */
export type ReplayPace = 'auto' | number;

/** The paces the person can choose besides `auto`, from the quickest. */
export const REPLAY_PACES_MS = [60, 90, 120, 160, 200, 250, 300, 400, 500] as const;

/** The pace kept for this browser, read defensively: anything but one of the paces offered is `auto`. */
export const replayPaceOf = (kept: unknown): ReplayPace => REPLAY_PACES_MS.find(ms => ms === kept) ?? 'auto';

/** How long each moment of a change of `steps` moments lasts, at the person's pace. */
export const replayStepMs = (steps: number, pace: ReplayPace = 'auto'): number => {
  if (pace !== 'auto') {
    return pace;
  }

  const total = Math.min(REPLAY_TOTAL_MS.max, Math.max(REPLAY_TOTAL_MS.min, steps * REPLAY_MOMENT_MS));

  return Math.min(REPLAY_STEP_MS.max, Math.max(REPLAY_STEP_MS.min, Math.round(total / Math.max(steps, 1))));
};

const text = (value: unknown): string => (typeof value === 'string' ? value : '');

/**
 * Whether an element is the same one, field by field: never by its text — the canvas's came off GraphQL, its fields in
 * the query's order, and the agent's off the channel in the document's, so every element read as changed and the
 * cursor walked the whole page.
 */
const same = (a: Element | undefined, b: Element | undefined): boolean =>
  a === b || (a !== undefined && b !== undefined && deepEqual(a, b));

/** The roots the canvas draws for a page: its layouts, outermost first, then the page. */
const rootsDrawnFor = (schema: Schema, pageId: string): string[] => {
  const page = schema.flat[pageId] as Element | undefined;
  if (!page) {
    return [];
  }

  const layouts = resolveLayoutChain(
    id => schema.flat[id] as Element | undefined,
    text(page.attributes.layout),
    text(page.attributes.layoutContainer)
  ).map(link => link.layout);

  return [...layouts, pageId];
};

/** The elements under each root, parents before their children, in the order they are drawn. */
const drawnOrder = (schema: Schema, roots: readonly string[]): { id: string; rootId: string }[] => {
  const order: { id: string; rootId: string }[] = [];
  const seen = new Set<string>();
  for (const rootId of roots) {
    const pending = [...((schema.flat[rootId] as Element | undefined)?.definition.items ?? [])].reverse();
    while (pending.length > 0) {
      const id = pending.pop();
      const element = id === undefined ? undefined : (schema.flat[id] as Element | undefined);
      if (id === undefined || !element || seen.has(id)) {
        continue;
      }

      seen.add(id);
      order.push({ id, rootId });
      pending.push(...[...(element.definition.items ?? [])].reverse());
    }
  }

  return order;
};

/** Where an element is, from the document it ends in: what a step keeps of it while its own change has not arrived. */
const placeOf = (element: Element): Pick<Element['definition'], 'rootId' | 'parentId' | 'items'> => ({
  rootId: element.definition.rootId,
  ...(element.definition.parentId === undefined ? {} : { parentId: element.definition.parentId }),
  ...(element.definition.items === undefined ? {} : { items: element.definition.items })
});

/**
 * An agent's change as moments to play on the canvas of the page open: each element it added or changed there arrives
 * in the order the page draws it — a parent before its children — the rest of the change (other pages, settings, what
 * it removed) at once, in the first. An element nothing changed is the very one the canvas has, so it draws nothing
 * again. No moments when nothing on the page open changed: the change is applied whole, as it was before.
 */
export const replayStepsOf = (before: Schema, after: Schema, pageId: string | undefined): ReplayStep[] => {
  if (pageId === undefined) {
    return [];
  }

  const order = drawnOrder(after, rootsDrawnFor(after, pageId));
  const added = new Set<string>();
  const shown: { id: string; rootId: string }[] = [];
  for (const each of order) {
    const was = before.flat[each.id] as Element | undefined;
    if (!was) {
      added.add(each.id);
      shown.push(each);
    } else if (!same(was, after.flat[each.id])) {
      shown.push(each);
    }
  }

  if (shown.length === 0) {
    return [];
  }

  // Past the most moments a change has, a few elements arrive in each.
  const perStep = Math.ceil(shown.length / MAX_REPLAY_STEPS);
  const groups: { id: string; rootId: string }[][] = [];
  for (let start = 0; start < shown.length; start += perStep) {
    groups.push(shown.slice(start, start + perStep));
  }

  // Unchanged: the canvas's own element, so it is not drawn again — and never the parent of one added.
  const unchanged = new Set(
    Object.keys(after.flat).filter(id => same(before.flat[id] as Element | undefined, after.flat[id]))
  );

  const documentAt = (pending: ReadonlySet<string>): Schema => {
    const flat: Record<string, Element> = {};
    for (const [id, element] of Object.entries(after.flat)) {
      const was = before.flat[id] as Element | undefined;
      if (unchanged.has(id) && was) {
        flat[id] = was;

        continue;
      }

      if (pending.has(id) && added.has(id)) {
        continue;
      }

      // Its own change not arrived yet: what it was, where it now is.
      const base =
        pending.has(id) && was ? { ...was, definition: { ...was.definition, ...placeOf(element) } } : element;
      const items = base.definition.items;
      const kept = items?.filter(child => !(pending.has(child) && added.has(child)));
      flat[id] =
        kept && items && kept.length !== items.length
          ? { ...base, definition: { ...base.definition, items: kept } }
          : base;
    }

    return { ...after, flat };
  };

  const pending = new Set(shown.map(each => each.id));
  const steps: ReplayStep[] = [];
  for (const group of groups) {
    for (const each of group) {
      pending.delete(each.id);
    }

    steps.push({ schema: documentAt(pending), focus: group[0] });
  }

  return steps;
};

/**
 * The page, other than the one open, where an agent's change is — for the canvas that follows the agent there: the
 * first of the space's pages, in their order, with an element added or changed. None when it changed none, or only
 * layouts, settings and what it removed; nor a page the change itself makes, which is not there to open until it lands.
 */
export const pageChangedBy = (before: Schema, after: Schema, pageId: string | undefined): string | undefined => {
  const roots = new Set<string>();
  for (const [id, element] of Object.entries(after.flat)) {
    if (!same(before.flat[id], element)) {
      roots.add(element.definition.rootId);
    }
  }

  return before.pages.find(page => page !== pageId && roots.has(page));
};

/**
 * What an agent's change still had to show, put on a document someone else changed meanwhile — the person, or another
 * collaborator — instead of the one it was played on: each element yet to arrive as the agent saved it, its parent
 * holding it, and everything else as it now is. `shown` is the document the play last handed the canvas: an element,
 * or a parent's list, that differs from it there was changed by someone else since, and is kept as they left it — the
 * agent's element never written over their edit, a list they changed given the agent's new members where the agent put
 * them. Played whole, the agent's document would undo their edit.
 */
export const finishOnto = (
  current: Schema,
  after: Schema,
  pending: readonly string[],
  shown: Schema['flat'] = current.flat
): Schema => {
  if (pending.length === 0) {
    return current;
  }

  // Who holds each element, read off the lists that hold them: `parentId` is not always written.
  const parents = new Map<string, string>();
  for (const [id, element] of Object.entries(after.flat)) {
    for (const child of element.definition.items ?? []) {
      parents.set(child, id);
    }
  }

  const touched = (id: string): boolean => Object.hasOwn(current.flat, id) && current.flat[id] !== shown[id];
  const flat = { ...current.flat };
  for (const id of pending) {
    const element = after.flat[id] as Element | undefined;
    if (!element) {
      continue;
    }

    // Theirs kept as they left it; held by its parent all the same.
    if (!touched(id)) {
      flat[id] = element;
    }

    const parentId = parents.get(id);
    const parent = parentId === undefined ? undefined : (after.flat[parentId] as Element | undefined);
    if (parentId === undefined || !parent) {
      continue;
    }

    const now = flat[parentId] as Element | undefined;
    if (!now) {
      flat[parentId] = parent;
      continue;
    }

    // Its list as the agent left it — or, changed by someone else since, theirs with the agent's member where it put it.
    const items = touched(parentId)
      ? withMember(now.definition.items ?? [], parent.definition.items ?? [], id)
      : (parent.definition.items ?? []);
    flat[parentId] = { ...now, definition: { ...now.definition, items } };
  }

  return { ...current, flat };
};

/** `items` holding `id` where `agents` has it, after the member it follows there — added when it is not, kept when it is. */
const withMember = (items: readonly string[], agents: readonly string[], id: string): string[] => {
  if (items.includes(id)) {
    return [...items];
  }

  const at = agents.indexOf(id);
  const before = agents
    .slice(0, at)
    .reverse()
    .find(member => items.includes(member));
  const index = before === undefined ? 0 : items.indexOf(before) + 1;

  return [...items.slice(0, index), id, ...items.slice(index)];
};
