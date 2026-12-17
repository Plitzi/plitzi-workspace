import type { Sketch, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

type State = { sketch: Sketch; pages: Record<string, SketchPage> };

/**
 * The operations that take a sketch from `after` back to `before` — undo, and with the two swapped redo: each page
 * changed put back as it was (its layers and objects whole, by `put`; made again when it was deleted, taken away when
 * it was made), its own fields and the sketch's notes, references, flows, kept blocks and title set back. Only what changed is
 * written, so what someone else did meanwhile elsewhere stays.
 */
export const operationsBack = (after: State, before: State): SketchOperation[] => {
  const operations: SketchOperation[] = [];
  const pageIds = new Set([...Object.keys(before.pages), ...Object.keys(after.pages)]);
  for (const pageId of pageIds) {
    const was = Object.hasOwn(before.pages, pageId) ? before.pages[pageId] : undefined;
    const is = Object.hasOwn(after.pages, pageId) ? after.pages[pageId] : undefined;
    if (was === is) {
      continue;
    }

    if (!was) {
      operations.push({ op: 'deletePage', pageId });
      continue;
    }

    if (!is) {
      operations.push({
        op: 'addPage',
        id: was.id,
        title: was.title,
        breakpoint: was.breakpoint,
        x: was.x,
        y: was.y,
        width: was.width,
        height: was.height,
        ...(was.note ? { note: was.note } : {}),
        source: was.source
      });
    }

    if (
      is &&
      (is.title !== was.title ||
        is.x !== was.x ||
        is.y !== was.y ||
        is.width !== was.width ||
        is.height !== was.height ||
        is.note !== was.note ||
        is.tries !== was.tries)
    ) {
      const tries: Record<string, string | null> = {};
      for (const name of new Set([...Object.keys(was.tries), ...Object.keys(is.tries)])) {
        tries[name] = was.tries[name] ?? null;
      }

      operations.push({
        op: 'updatePage',
        pageId,
        title: was.title,
        breakpoint: was.breakpoint,
        x: was.x,
        y: was.y,
        width: was.width,
        height: was.height,
        note: was.note ?? null,
        tries
      });
    }

    // Its layers and objects put back after its size: a page resized takes what it holds with it, and they go back
    // whole, where they were.
    const current = is?.nodes ?? {};
    const changed = Object.values(was.nodes).filter(node => current[node.id] !== node);
    const added = Object.keys(current).filter(id => !Object.hasOwn(was.nodes, id));
    if (changed.length > 0 || added.length > 0) {
      operations.push({ op: 'put', pageId, nodes: changed, ...(added.length > 0 ? { remove: added } : {}) });
    }
  }

  const { sketch: wasSketch } = before;
  const { sketch: isSketch } = after;
  if (wasSketch.title !== isSketch.title) {
    operations.push({ op: 'updateSketch', title: wasSketch.title });
  }

  for (const note of isSketch.notes.filter(note => !wasSketch.notes.some(old => old.id === note.id))) {
    operations.push({ op: 'deleteNote', id: note.id });
  }

  for (const note of wasSketch.notes) {
    const now = isSketch.notes.find(each => each.id === note.id);
    if (!now) {
      operations.push({
        op: 'addNote',
        id: note.id,
        text: note.text,
        x: note.x,
        y: note.y,
        width: note.width,
        height: note.height
      });
    } else if (now !== note) {
      operations.push({
        op: 'updateNote',
        id: note.id,
        text: note.text,
        x: note.x,
        y: note.y,
        width: note.width,
        height: note.height
      });
    }
  }

  for (const reference of isSketch.references.filter(each => !wasSketch.references.some(old => old.id === each.id))) {
    operations.push({ op: 'deleteReference', id: reference.id });
  }

  for (const reference of wasSketch.references) {
    const now = isSketch.references.find(each => each.id === reference.id);
    if (!now) {
      const { id, title, picture, x, y, width, height } = reference;
      operations.push({ op: 'addReference', id, title, picture, x, y, width, height });
    } else if (now !== reference) {
      const { id, title, x, y, width, height } = reference;
      operations.push({ op: 'updateReference', id, title, x, y, width, height });
    }
  }

  for (const flow of isSketch.flows.filter(each => !wasSketch.flows.some(old => old.id === each.id))) {
    operations.push({ op: 'deleteFlow', id: flow.id });
  }

  for (const flow of wasSketch.flows) {
    const now = isSketch.flows.find(each => each.id === flow.id);
    if (!now) {
      operations.push({
        op: 'addFlow',
        id: flow.id,
        name: flow.name,
        startPageId: flow.startPageId,
        pageIds: flow.pageIds
      });
    } else if (now !== flow) {
      operations.push({
        op: 'updateFlow',
        id: flow.id,
        name: flow.name,
        startPageId: flow.startPageId,
        pageIds: flow.pageIds
      });
    }
  }

  const wasBlocks = wasSketch.blocks ?? [];
  const isBlocks = isSketch.blocks ?? [];
  for (const block of isBlocks.filter(each => !wasBlocks.some(old => old.id === each.id))) {
    operations.push({ op: 'deleteBlock', id: block.id });
  }

  for (const block of wasBlocks) {
    const now = isBlocks.find(each => each.id === block.id);
    if (!now) {
      operations.push({ op: 'pasteBlock', id: block.id, name: block.name, nodes: block.nodes });
    } else if (now.name !== block.name) {
      operations.push({ op: 'updateBlock', id: block.id, name: block.name });
    }
  }

  return operations;
};
