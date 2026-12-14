import { SKETCH_BLOCK_ROOT, SKETCH_LIMITS, ancestorsOf, descendantsOf, placeNodes } from '@plitzi/sdk-shared/sketch';

import { Refused, freshId, nodeOf, pageOf, stamp } from './session';

import type { Session } from './session';
import type { SketchOperation } from './types';
import type { SketchBlock, SketchNode } from '@plitzi/sdk-shared/sketch';

type BlockOperation = Extract<SketchOperation, { op: 'keepBlock' | 'pasteBlock' | 'updateBlock' | 'deleteBlock' }>;

const blocksOf = (session: Session): SketchBlock[] => session.sketch.blocks ?? [];

const missing = (id: string) => new Refused('sketch-page-unknown', `the sketch keeps no block \`${id}\``);

const roomFor = (session: Session, nodes: number): void => {
  if (blocksOf(session).length >= SKETCH_LIMITS.blocksPerSketch) {
    throw new Refused(
      'sketch-limit',
      `a sketch keeps ${String(SKETCH_LIMITS.blocksPerSketch)} blocks at most: delete one it no longer needs first`
    );
  }

  if (nodes > SKETCH_LIMITS.nodesPerBlock) {
    throw new Refused(
      'sketch-limit',
      `a block holds ${String(SKETCH_LIMITS.nodesPerBlock)} layers and objects at most; this one has ${String(nodes)}`
    );
  }
};

/**
 * What a block is made of, checked as a tree: every layer and object held by the block or by a layer of it, each
 * once, none inside itself — what its code carries is anyone's, and is read as nothing more.
 */
const checkTree = (nodes: readonly SketchNode[]): void => {
  const byId = new Map(nodes.map(node => [node.id, node]));
  if (byId.size !== nodes.length) {
    throw new Refused('sketch-parent', 'a block names a layer or object twice');
  }

  for (const node of nodes) {
    const seen = new Set<string>([node.id]);
    let parentId = node.parentId;
    while (parentId !== SKETCH_BLOCK_ROOT) {
      const parent = byId.get(parentId);
      if (parent?.type !== 'layer' || seen.has(parentId)) {
        throw new Refused(
          'sketch-parent',
          `\`${node.id}\` of the block is held by \`${parentId}\`, which is not the block nor a layer of it`
        );
      }

      seen.add(parentId);
      parentId = parent.parentId;
    }
  }
};

const sizeOf = (nodes: readonly SketchNode[]): { width: number; height: number } => {
  const tops = nodes.filter(node => node.parentId === SKETCH_BLOCK_ROOT);

  return {
    width: Math.max(1, ...tops.map(node => node.box.x + node.box.width)),
    height: Math.max(1, ...tops.map(node => node.box.y + node.box.height))
  };
};

const keep = (session: Session, block: Omit<SketchBlock, 'createdBy' | 'createdAt'>): void => {
  stamp(session, {
    ...session.sketch,
    blocks: [...blocksOf(session), { ...block, createdBy: session.context.author, createdAt: session.context.now }]
  });
  session.answers.push(
    `block ${block.id} "${block.name}" kept: ${String(block.nodes.length)} layers and objects, ${String(block.width)}×${String(block.height)}`
  );
};

/** A block kept on the sketch, from a page or from its code, renamed, or let go. */
export const runBlockOperation = (session: Session, operation: BlockOperation): void => {
  const taken = (id: string) => blocksOf(session).some(block => block.id === id);
  switch (operation.op) {
    case 'keepBlock': {
      const page = pageOf(session, operation.pageId);
      for (const id of operation.ids) {
        nodeOf(page, id);
      }

      // The top of what is kept: what no other kept layer holds — each taken with all it holds.
      const asked = new Set(operation.ids);
      const tops = operation.ids.filter(id => !ancestorsOf(page, id).some(layer => asked.has(layer.id)));
      const placed = placeNodes(page);
      const left = Math.min(...tops.map(id => placed[id].x));
      const top = Math.min(...tops.map(id => placed[id].y));
      const nodes = tops.flatMap(id => {
        const node = page.nodes[id];
        const box = {
          ...node.box,
          x: placed[id].x - left,
          y: placed[id].y - top,
          width: placed[id].width,
          height: placed[id].height
        };

        return [
          { ...node, parentId: SKETCH_BLOCK_ROOT, box },
          ...(node.type === 'layer' ? descendantsOf(page, id) : [])
        ];
      });
      roomFor(session, nodes.length);
      keep(session, {
        id: freshId(session, 'block', taken, operation.id),
        name: operation.name,
        nodes,
        ...sizeOf(nodes)
      });

      return;
    }
    case 'pasteBlock': {
      checkTree(operation.nodes);
      roomFor(session, operation.nodes.length);
      keep(session, {
        id: freshId(session, 'block', taken, operation.id),
        name: operation.name,
        nodes: operation.nodes,
        ...sizeOf(operation.nodes)
      });

      return;
    }
    case 'updateBlock':
      if (!taken(operation.id)) {
        throw missing(operation.id);
      }

      stamp(session, {
        ...session.sketch,
        blocks: blocksOf(session).map(block => (block.id === operation.id ? { ...block, name: operation.name } : block))
      });

      return;
    case 'deleteBlock':
      if (!taken(operation.id)) {
        throw missing(operation.id);
      }

      stamp(session, { ...session.sketch, blocks: blocksOf(session).filter(block => block.id !== operation.id) });
  }
};
