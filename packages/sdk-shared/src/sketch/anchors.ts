import { arrangedHeight } from './layout';
import { childrenOf } from './tree';

import type { SketchAnchor, SketchAnchorSide, SketchBox, SketchPage } from './types';

type Size = { width: number; height: number };

/** How much of what holds it a node has to take, at most this far from both edges, to read as stretched across it. */
const STRETCHED = { share: 0.8, margin: 0.1 };

/** How near the middle a node's middle has to be to read as centred, as a share of what holds it (2 pixels at least). */
const CENTRED = 0.02;

/** One axis of a node's anchor read off where it is: stretched across, centred, nearer the end, or at the start. */
const sideOf = (at: number, length: number, room: number): SketchAnchorSide => {
  const before = at;
  const after = room - (at + length);
  if (length >= room * STRETCHED.share && before <= room * STRETCHED.margin && after <= room * STRETCHED.margin) {
    return 'both';
  }

  if (Math.abs(at + length / 2 - room / 2) <= Math.max(2, room * CENTRED)) {
    return 'center';
  }

  return after < before ? 'end' : 'start';
};

/**
 * A node's anchor on both axes: what it says, or what where it is reads as (`SketchAnchor`). Across, read off where it
 * is; down, the start unless said — a page grows as what it holds does (a block added, a row gone on to a next line),
 * and what was centred or low on it stays where it was drawn.
 */
export const anchorOf = (box: SketchBox, holder: Size, said?: SketchAnchor): Required<SketchAnchor> => ({
  x: said?.x ?? sideOf(box.x, box.width, holder.width),
  y: said?.y ?? 'start'
});

/** One axis followed: where it starts and how long it is once what holds it goes `from` one length `to` another. */
const follow = (side: SketchAnchorSide, at: number, length: number, from: number, to: number) => {
  const grown = to - from;
  switch (side) {
    case 'start':
      return { at, length };
    case 'end':
      return { at: at + grown, length };
    case 'both':
      return { at, length: Math.max(1, length + grown) };
    case 'center':
      return { at: at + grown / 2, length };
    case 'scale': {
      const ratio = from > 0 ? to / from : 1;

      return { at: at * ratio, length: Math.max(1, length * ratio) };
    }
  }
};

/** A node's box once what holds it is resized `from` one size `to` another, as its anchor says. */
export const followResize = (box: SketchBox, anchor: Required<SketchAnchor>, from: Size, to: Size): SketchBox => {
  const x = follow(anchor.x, box.x, box.width, from.width, to.width);
  const y = follow(anchor.y, box.y, box.height, from.height, to.height);

  return { ...box, x: x.at, y: y.at, width: x.length, height: y.length };
};

/** Whether a height is the one its content needs, give or take a pixel: a layer drawn around what it holds. */
const hugs = (height: number, needed: number | undefined): needed is number =>
  needed !== undefined && Math.abs(height - needed) <= 1;

/**
 * What a page or a free layer holds once it is resized `from` one size `to` another: each member where its anchor puts
 * it — and, a free layer of them resized with it, what that one holds in turn. What an arranged layer holds is placed
 * by the layer as it is drawn; the layer, drawn around what it holds, takes the height that needs at its new width (a
 * row gone on to a next line, a grid to fewer columns), and what is below it in the same holder moves by as much. The
 * anchors are read off before anything moves.
 */
export const resizeFree = (
  page: Pick<SketchPage, 'id' | 'nodes'>,
  holderId: string,
  from: Size,
  to: Size
): Record<string, SketchBox> => {
  const moved: Record<string, SketchBox> = {};
  if (from.width === to.width && from.height === to.height) {
    return moved;
  }

  const members = childrenOf(page, holderId);
  const followed = new Map(
    members.map(member => [member.id, followResize(member.box, anchorOf(member.box, from, member.anchor), from, to)])
  );

  // An arranged layer that hugged what it holds keeps hugging it; what was below it moves by its change of height.
  const grown: { bottom: number; by: number }[] = [];
  for (const member of members) {
    const box = followed.get(member.id);
    if (!box || member.type !== 'layer' || box.width === member.box.width) {
      continue;
    }

    const before = arrangedHeight(page, member, member.box.width);
    const after = arrangedHeight(page, member, box.width);
    if (hugs(member.box.height, before) && after !== undefined && after !== member.box.height) {
      grown.push({ bottom: member.box.y + member.box.height, by: after - member.box.height });
      followed.set(member.id, { ...box, height: after });
    }
  }

  for (const member of members) {
    const box = followed.get(member.id);
    if (!box) {
      continue;
    }

    const shift = grown.filter(growth => member.box.y >= growth.bottom - 1).reduce((sum, growth) => sum + growth.by, 0);
    const next = shift === 0 ? box : { ...box, y: box.y + shift };
    if (
      next.x === member.box.x &&
      next.y === member.box.y &&
      next.width === member.box.width &&
      next.height === member.box.height
    ) {
      continue;
    }

    moved[member.id] = next;
    if (member.type === 'layer' && member.arrangement.mode === 'free') {
      Object.assign(moved, resizeFree(page, member.id, member.box, next));
    }
  }

  return moved;
};
