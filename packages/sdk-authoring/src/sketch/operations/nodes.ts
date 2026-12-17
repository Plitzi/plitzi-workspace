import { childrenOf, descendantsOf, placeNodes, topZ } from '@plitzi/sdk-shared/sketch';

import { SKETCH_GAP, SKETCH_KIND_SIZES, SKETCH_LAYER_SIZE } from './defaults';
import {
  Refused,
  applyEntries,
  applyFields,
  applyLayerFields,
  finite,
  freshId,
  isArranged,
  nodeOf,
  pageOf,
  parentOf,
  patchLook,
  placeNew,
  touch,
  where,
  withoutKeys,
  writePage
} from './session';
import { sketchTextHeight } from '../measure';
import { followedSaid, followHolder } from './resize';

import type { Session } from './session';
import type { SketchNewLayer, SketchNewObject, SketchOperation } from './types';
import type {
  SketchBox,
  SketchLayer,
  SketchNode,
  SketchObject,
  SketchObjectKind,
  SketchPage
} from '@plitzi/sdk-shared/sketch';

type NodeOperation = Extract<
  SketchOperation,
  { op: 'add' | 'update' | 'reparent' | 'order' | 'duplicate' | 'delete' | 'put' }
>;

const TEXT_KINDS: ReadonlySet<SketchObjectKind> = new Set(['heading', 'text', 'button', 'link', 'input']);

const isTaken = (page: SketchPage) => (id: string) => id === page.id || Object.hasOwn(page.nodes, id);

const checkBox = (id: string, box: Partial<SketchBox> | undefined) => {
  for (const [key, value] of Object.entries(box ?? {})) {
    finite(value, `${id}'s ${key}`);
  }
};

const addLayer = (session: Session, page: SketchPage, spec: SketchNewLayer): SketchPage => {
  const parentId = parentOf(page, spec.parentId);
  const id = freshId(session, 'layer', isTaken(page), spec.id);
  checkBox(id, spec.box);
  const members = (spec.members ?? []).map(memberId => nodeOf(page, memberId));
  const strays = members.filter(member => member.parentId !== parentId);
  if (strays.length > 0) {
    throw new Refused(
      'sketch-parent',
      `${strays.map(member => member.id).join(', ')} not in the layer the new one goes in`,
      { pageId: page.id }
    );
  }

  const around =
    members.length > 0
      ? {
          x: Math.min(...members.map(member => member.box.x)),
          y: Math.min(...members.map(member => member.box.y)),
          right: Math.max(...members.map(member => member.box.x + member.box.width)),
          bottom: Math.max(...members.map(member => member.box.y + member.box.height))
        }
      : undefined;
  const size = around
    ? { width: around.right - around.x, height: around.bottom - around.y }
    : { width: spec.box?.width ?? SKETCH_LAYER_SIZE.width, height: spec.box?.height ?? SKETCH_LAYER_SIZE.height };
  const at = around ?? placeNew(page, parentId, size, spec.place);
  const arranged = isArranged(page, parentId);
  const layer: SketchLayer = {
    id,
    parentId,
    type: 'layer',
    box: { x: arranged ? 0 : at.x, y: arranged ? 0 : at.y, ...size, rotation: 0, ...spec.box },
    z: topZ(page, parentId) + 1,
    version: 1,
    arrangement: spec.arrangement ?? { mode: 'free' },
    look: spec.look ?? {},
    ...(spec.name ? { name: spec.name } : {}),
    ...(spec.anchor ? { anchor: spec.anchor } : {}),
    ...(spec.intents ? { intents: spec.intents } : {})
  };
  const nodes = { ...page.nodes, [id]: layer };
  const free = layer.arrangement.mode === 'free';
  for (const member of members) {
    nodes[member.id] = {
      ...member,
      parentId: id,
      box: free
        ? { ...member.box, x: member.box.x - layer.box.x, y: member.box.y - layer.box.y }
        : { ...member.box, x: 0, y: 0 },
      version: member.version + 1
    };
  }

  return { ...page, nodes };
};

const addObject = (session: Session, page: SketchPage, spec: SketchNewObject): SketchPage => {
  const parentId = parentOf(page, spec.parentId);
  const id = freshId(session, spec.kind, isTaken(page), spec.id);
  checkBox(id, spec.box);
  const base = SKETCH_KIND_SIZES[spec.kind];
  const width = spec.box?.width ?? base.width;
  const draft = applyFields(
    {
      id,
      parentId,
      type: 'object',
      kind: spec.kind,
      box: { x: 0, y: 0, width, height: spec.box?.height ?? base.height, rotation: 0 },
      z: topZ(page, parentId) + 1,
      version: 1,
      look: spec.look ?? {},
      ...(spec.anchor ? { anchor: spec.anchor } : {}),
      ...(spec.intents ? { intents: spec.intents } : {})
    },
    spec
  );
  // Words given no height take the height they come out at, in the width they were given.
  const height =
    spec.box?.height ??
    (TEXT_KINDS.has(spec.kind) && draft.text ? Math.max(base.height, Math.ceil(sketchTextHeight(draft))) : base.height);
  const at = placeNew(page, parentId, { width, height }, spec.place);
  const arranged = isArranged(page, parentId);
  const object: SketchObject = {
    ...draft,
    box: {
      x: arranged ? 0 : (spec.box?.x ?? at.x),
      y: arranged ? 0 : (spec.box?.y ?? at.y),
      width,
      height,
      rotation: spec.box?.rotation ?? 0
    }
  };

  return { ...page, nodes: { ...page.nodes, [id]: object } };
};

const update = (session: Session, operation: Extract<NodeOperation, { op: 'update' }>) => {
  const page = pageOf(session, operation.pageId);
  const node = nodeOf(page, operation.id, operation.version);
  checkBox(node.id, operation.box);
  const intents = applyEntries(node.intents ?? {}, operation.intents);

  const common = {
    box: { ...node.box, ...operation.box },
    look: patchLook(node.look, operation.look),
    version: node.version + 1,
    ...(Object.keys(intents).length > 0 ? { intents } : {})
  };
  const next: SketchNode =
    node.type === 'layer'
      ? applyLayerFields(
          { ...node, ...common, ...(operation.arrangement ? { arrangement: operation.arrangement } : {}) },
          operation.fields
        )
      : applyFields({ ...node, ...common }, operation.fields);
  if (!operation.intents && node.intents === undefined) {
    delete next.intents;
  }

  if (operation.anchor === null) {
    delete next.anchor;
  } else if (operation.anchor) {
    next.anchor = operation.anchor;
  }

  // A free layer resized takes what it holds with it, each as its anchor says; an arranged one places its own.
  const followed =
    next.type === 'layer' && next.arrangement.mode === 'free'
      ? followHolder({ ...page, nodes: { ...page.nodes, [node.id]: next } }, node.id, node.box, next.box)
      : { page: { ...page, nodes: { ...page.nodes, [node.id]: next } }, moved: 0 };
  const written = writePage(session, followed.page);
  touch(session, page.id, node.id);
  session.answers.push(`${node.id} now ${where(written, next)}${followedSaid(followed.moved)}`);
};

const reparent = (session: Session, operation: Extract<NodeOperation, { op: 'reparent' }>) => {
  const page = pageOf(session, operation.pageId);
  const node = nodeOf(page, operation.id, operation.version);
  const parentId = parentOf(page, operation.parentId);
  if (
    node.type === 'layer' &&
    (parentId === node.id || descendantsOf(page, node.id).some(inner => inner.id === parentId))
  ) {
    throw new Refused('sketch-parent', `layer ${node.id} cannot go inside itself`, {
      pageId: page.id,
      nodeId: node.id
    });
  }

  const placed = placeNodes(page);
  const from = placed[node.id];
  const into = parentId === page.id ? { x: 0, y: 0 } : placed[parentId];
  const box = isArranged(page, parentId)
    ? { ...node.box, x: 0, y: 0 }
    : { ...node.box, x: from.x - into.x, y: from.y - into.y };
  const moved: SketchNode = { ...node, parentId, box, z: topZ(page, parentId) + 1, version: node.version + 1 };
  const written = writePage(session, { ...page, nodes: { ...page.nodes, [node.id]: moved } });
  touch(session, page.id, node.id);
  session.answers.push(
    `${node.id} moved into ${parentId === page.id ? 'the page' : `layer ${parentId}`}, ${where(written, moved)}`
  );
};

const order = (session: Session, operation: Extract<NodeOperation, { op: 'order' }>) => {
  const page = pageOf(session, operation.pageId);
  const node = nodeOf(page, operation.id, operation.version);
  const siblings = childrenOf(page, node.parentId);
  const index = siblings.findIndex(sibling => sibling.id === node.id);
  const rest = siblings.filter(sibling => sibling.id !== node.id);
  const step = operation.to === 'forward' ? 1 : -1;
  const to =
    operation.to === 'front'
      ? rest.length
      : operation.to === 'back'
        ? 0
        : Math.max(0, Math.min(rest.length, index + step));
  rest.splice(to, 0, node);
  const nodes = { ...page.nodes };
  rest.forEach((sibling, position) => {
    if (sibling.z !== position + 1) {
      nodes[sibling.id] = { ...sibling, z: position + 1, version: sibling.version + 1 };
      touch(session, page.id, sibling.id);
    }
  });
  writePage(session, { ...page, nodes });
  session.answers.push(`${node.id} is ${String(to + 1)} of ${String(rest.length)} in its layer, bottom first`);
};

const duplicate = (session: Session, operation: Extract<NodeOperation, { op: 'duplicate' }>) => {
  const page = pageOf(session, operation.pageId);
  const nodes = { ...page.nodes };
  const made: string[] = [];
  for (const original of operation.ids.map(id => nodeOf(page, id))) {
    const inner = original.type === 'layer' ? descendantsOf(page, original.id) : [];
    const ids = new Map<string, string>();
    for (const node of [original, ...inner]) {
      ids.set(
        node.id,
        freshId(
          session,
          node.type === 'layer' ? 'layer' : node.kind,
          id => Object.hasOwn(nodes, id) || [...ids.values()].includes(id)
        )
      );
    }

    const shifted = isArranged(page, original.parentId)
      ? original.box
      : { ...original.box, x: original.box.x + SKETCH_GAP, y: original.box.y + SKETCH_GAP };
    const top = topZ({ nodes }, original.parentId) + 1;
    for (const node of [original, ...inner]) {
      const id = ids.get(node.id) ?? node.id;
      const isOriginal = node.id === original.id;
      nodes[id] = {
        ...node,
        id,
        parentId: ids.get(node.parentId) ?? node.parentId,
        box: isOriginal ? shifted : node.box,
        z: isOriginal ? top : node.z,
        version: 1
      };
      touch(session, page.id, id);
    }

    made.push(`${original.id} → ${ids.get(original.id) ?? ''}`);
  }

  writePage(session, { ...page, nodes });
  session.answers.push(`duplicated ${made.join(', ')}`);
};

const remove = (session: Session, operation: Extract<NodeOperation, { op: 'delete' }>) => {
  const page = pageOf(session, operation.pageId);
  const gone = new Set(
    operation.ids
      .map(id => nodeOf(page, id))
      .flatMap(node => [node, ...(node.type === 'layer' ? descendantsOf(page, node.id) : [])])
      .map(node => node.id)
  );

  writePage(session, { ...page, nodes: withoutKeys(page.nodes, gone) });
  session.answers.push(`deleted ${String(gone.size)} layer(s) and object(s) from "${page.title}"`);
};

/**
 * Layers and objects put back as they were, and others taken away — undo and redo: each one put keeps its id and
 * takes a version past the one it has now, so a write made against what it replaced is refused.
 */
const put = (session: Session, operation: Extract<NodeOperation, { op: 'put' }>) => {
  const page = pageOf(session, operation.pageId);
  const removed = new Set((operation.remove ?? []).filter(id => Object.hasOwn(page.nodes, id)));
  for (const id of removed) {
    touch(session, page.id, id);
  }

  const nodes = withoutKeys(page.nodes, removed);

  for (const node of operation.nodes) {
    const now = Object.hasOwn(page.nodes, node.id) ? page.nodes[node.id].version : 0;
    nodes[node.id] = { ...node, version: Math.max(now, node.version) + 1 };
    touch(session, page.id, node.id);
  }

  writePage(session, { ...page, nodes });
  session.answers.push(
    `put back ${String(operation.nodes.length)} and took away ${String(operation.remove?.length ?? 0)} on "${page.title}"`
  );
};

/** A change to a page's layers and objects. */
export const runNodeOperation = (session: Session, operation: NodeOperation): void => {
  switch (operation.op) {
    case 'add': {
      const page = pageOf(session, operation.pageId);
      const next =
        operation.node.type === 'layer'
          ? addLayer(session, page, operation.node)
          : addObject(session, page, operation.node);
      const written = writePage(session, next);
      const added = Object.keys(next.nodes).find(id => !Object.hasOwn(page.nodes, id)) ?? '';
      for (const id of Object.keys(next.nodes)) {
        if (next.nodes[id] !== page.nodes[id]) {
          touch(session, page.id, id);
        }
      }

      const node = written.nodes[added];
      session.answers.push(`added ${node.type === 'layer' ? 'layer' : node.kind} ${added} ${where(written, node)}`);

      return;
    }
    case 'update':
      update(session, operation);

      return;
    case 'reparent':
      reparent(session, operation);

      return;
    case 'order':
      order(session, operation);

      return;
    case 'duplicate':
      duplicate(session, operation);

      return;
    case 'delete':
      remove(session, operation);

      return;
    case 'put':
      put(session, operation);
  }
};
