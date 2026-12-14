import { MAX_REPLAY_STEPS } from '@pmodules/Collaboration/helpers/agentReplay';

import type { SketchNode, SketchPage } from '@plitzi/sdk-shared/sketch';

/** A page an agent's write changed: as it was (none, a page it made) and as it is now. */
export type SketchPageChange = { before: SketchPage | undefined; after: SketchPage };

/**
 * One moment of an agent's write played on the sketch: the pages it changed as they are then shown, and what it is on
 * — the layer or object that just arrived.
 */
export type SketchReplayStep = { pages: Record<string, SketchPage>; focus: { pageId: string; nodeId: string } };

/** A page's layers and objects in the order it draws them: a layer before what it holds, each holder's by its order. */
const drawnOrder = (page: SketchPage): SketchNode[] => {
  const held = new Map<string, SketchNode[]>();
  for (const node of Object.values(page.nodes)) {
    held.set(node.parentId, [...(held.get(node.parentId) ?? []), node]);
  }

  const order: SketchNode[] = [];
  const visit = (parentId: string) => {
    for (const node of (held.get(parentId) ?? []).toSorted((a, b) => a.z - b.z)) {
      order.push(node);
      visit(node.id);
    }
  };
  visit(page.id);

  return order;
};

/**
 * A page as it is shown while what is `pending` has yet to arrive: a layer or object the agent added left out, one it
 * changed as it was — and what then hangs from nothing shown (a member of a layer yet to arrive) left out until it does.
 */
const pageAt = (change: SketchPageChange, pending: ReadonlySet<string>): SketchPage => {
  const { before, after } = change;
  const nodes: Record<string, SketchNode> = {};
  for (const [id, node] of Object.entries(after.nodes)) {
    if (!pending.has(id)) {
      nodes[id] = node;
    } else if (before && Object.hasOwn(before.nodes, id)) {
      nodes[id] = before.nodes[id];
    }
  }

  // What hangs from nothing shown waits for what holds it.
  const shown = (node: SketchNode): boolean => {
    let parentId = node.parentId;
    const seen = new Set<string>();
    while (parentId !== after.id) {
      if (seen.has(parentId) || !Object.hasOwn(nodes, parentId)) {
        return false;
      }

      seen.add(parentId);
      parentId = nodes[parentId].parentId;
    }

    return true;
  };

  return { ...after, nodes: Object.fromEntries(Object.entries(nodes).filter(([, node]) => shown(node))) };
};

/**
 * An agent's write as moments to play on the sketch, as the builder's canvas plays one (`replayStepsOf`): each layer
 * and object it added or changed arrives in the order its page draws it — a layer before what it holds — page after
 * page in the sketch's order, its cursor on each; the rest of the write (what it removed, a page's own fields, notes)
 * at once, in the first. Past the most moments a change has, a few arrive in each. No moments when it added or
 * changed none: the write is shown whole.
 */
export const sketchReplayStepsOf = (
  changes: readonly SketchPageChange[],
  pageOrder: readonly string[]
): SketchReplayStep[] => {
  const ordered = changes.toSorted((a, b) => pageOrder.indexOf(a.after.id) - pageOrder.indexOf(b.after.id));
  const shown = ordered.flatMap(change =>
    drawnOrder(change.after)
      .filter(node => change.before?.nodes[node.id]?.version !== node.version)
      .map(node => ({ change, nodeId: node.id }))
  );
  if (shown.length === 0) {
    return [];
  }

  const perStep = Math.ceil(shown.length / MAX_REPLAY_STEPS);
  const pending = new Map(ordered.map(change => [change.after.id, new Set<string>()]));
  for (const each of shown) {
    pending.get(each.change.after.id)?.add(each.nodeId);
  }

  const steps: SketchReplayStep[] = [];
  for (let start = 0; start < shown.length; start += perStep) {
    const group = shown.slice(start, start + perStep);
    for (const each of group) {
      pending.get(each.change.after.id)?.delete(each.nodeId);
    }

    steps.push({
      pages: Object.fromEntries(
        ordered.map(change => [change.after.id, pageAt(change, pending.get(change.after.id) ?? new Set())])
      ),
      focus: { pageId: group[0].change.after.id, nodeId: group[0].nodeId }
    });
  }

  return steps;
};
