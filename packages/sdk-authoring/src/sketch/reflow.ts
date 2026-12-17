import { arrangedHeight, childrenOf, placeNodes } from '@plitzi/sdk-shared/sketch';

import { sketchTextHeight } from './measure';

import type { SketchBox, SketchNode, SketchPage } from '@plitzi/sdk-shared/sketch';

type Rect = { x: number; y: number; width: number; height: number };

/** What is too small to grow or shrink with the page — an icon, a dot, a small shape: kept its size. */
const SMALL = 64;

/** How many pixels apart what is stacked is put, where it stood side by side. */
const STACK_GAP = 16;

/** How narrow each thing may get side by side before the row it is in is stacked instead. */
const narrowest = (node: SketchNode): number => {
  if (node.type === 'layer') {
    return 200;
  }

  switch (node.kind) {
    case 'heading':
    case 'text':
    case 'input':
      return 160;
    case 'button':
    case 'link':
      return Math.min(node.box.width, 120);
    default:
      return Math.min(node.box.width, 120);
  }
};

/** What is said in words is as tall as its words come out at its new width; a picture keeps its shape. */
const heightAt = (node: SketchNode, width: number, size: number | undefined): number => {
  if (node.type === 'object' && (node.kind === 'image' || node.kind === 'shape') && node.box.width > 0) {
    return Math.round((node.box.height * width) / node.box.width);
  }

  if (node.type === 'object' && node.text && ['heading', 'text', 'link'].includes(node.kind)) {
    const look = size === undefined ? node.look : { ...node.look, fontSize: size };
    const said = Math.ceil(sketchTextHeight({ ...node, look, box: { ...node.box, width } })) + 4;

    // Words whose size is said are as tall as they come out — shorter too, a heading made smaller; words the space's
    // classes size keep at least the room they were drawn in.
    return node.kind === 'link'
      ? Math.max(44, said)
      : look.fontSize === undefined
        ? Math.max(node.box.height, said)
        : said;
  }

  return node.box.height;
};

/**
 * A heading made smaller as the room it is given narrows: what reads big across a desktop fills a tablet's column or a
 * phone's width with a word a line — about nine letters' worth of its size a line at least, never under 24.
 */
const sizeOn = (node: SketchNode, width: number): number | undefined => {
  const size = node.type === 'object' && node.kind === 'heading' ? node.look.fontSize : undefined;
  if (size === undefined || width >= node.box.width) {
    return undefined;
  }

  const fitting = Math.max(24, Math.round(width / 9));

  return fitting < size ? fitting : undefined;
};

const areaOf = (box: Rect): number => Math.max(0, box.width) * Math.max(0, box.height);

const overlapOf = (a: Rect, b: Rect): number =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

/**
 * What rides on another — the dish of the day laid over a hero's photo, a badge on a card: more than half of it over
 * a bigger one of the same holder. Laid out with it, not beside it: as a member of its own it joined the photo and the
 * words into one column, and kept where it was drawn, the words ran over each other.
 */
const hostsOf = (members: readonly Member[]): Map<Member, Member> => {
  const hosts = new Map<Member, Member>();
  for (const member of members) {
    const host = members
      .filter(other => other !== member && areaOf(other.box) > areaOf(member.box))
      .filter(other => overlapOf(member.box, other.box) >= areaOf(member.box) / 2)
      .sort((a, b) => areaOf(b.box) - areaOf(a.box))
      .at(0);
    if (host) {
      hosts.set(member, host);
    }
  }

  return hosts;
};

type Member = { node: SketchNode; box: Rect };

/** What a row is made of: one thing, or a column of several one above another, as wide as they reach. */
type Item = { box: Rect; node?: SketchNode; members: Member[] };

/** What a region holds in rows: those beside each other, top to bottom — a row as tall as its tallest reaches. */
const rowsOf = (members: readonly Member[]): Member[][] => {
  const rows: Member[][] = [];
  let bottom = -Infinity;
  for (const member of [...members].sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x)) {
    const last = rows.at(-1);
    if (last && member.box.y < bottom) {
      last.push(member);
      bottom = Math.max(bottom, member.box.y + member.box.height);
    } else {
      rows.push([member]);
      bottom = member.box.y + member.box.height;
    }
  }

  return rows;
};

const around = (members: readonly Member[]): Rect => {
  const x = Math.min(...members.map(member => member.box.x));
  const y = Math.min(...members.map(member => member.box.y));

  return {
    x,
    y,
    width: Math.max(...members.map(member => member.box.x + member.box.width)) - x,
    height: Math.max(...members.map(member => member.box.y + member.box.height)) - y
  };
};

/** A row in its columns, left to right: what stands one above another in it — a hero's words beside its picture. */
const columnsOf = (row: readonly Member[]): Item[] => {
  const columns: Member[][] = [];
  let right = -Infinity;
  for (const member of [...row].sort((a, b) => a.box.x - b.box.x)) {
    const last = columns.at(-1);
    if (last && member.box.x < right) {
      last.push(member);
      right = Math.max(right, member.box.x + member.box.width);
    } else {
      columns.push([member]);
      right = member.box.x + member.box.width;
    }
  }

  return columns.map(members =>
    members.length === 1 ? { box: members[0].box, node: members[0].node, members } : { box: around(members), members }
  );
};

/** Whether a thing keeps its own width wherever it goes: a button, a link, an icon — never stretched across a row. */
const keepsWidth = (item: Item): boolean =>
  item.node?.type === 'object' && ['button', 'link', 'icon'].includes(item.node.kind);

/** How narrow a thing of a row may get side by side: a column of several as a layer. */
const narrowestOf = (item: Item): number => (item.node ? narrowest(item.node) : 200);

/**
 * A page's layers and objects laid out again at another width, as a page made for it would be: its rows, and in each
 * its columns (what stands one above another, a hero's words beside its picture), kept side by side — grown or shrunk
 * with the page — while each still has room, else wrapped as words wrap: each as narrow as it may be, the next on the
 * line while it fits; cards of one width sharing a line, a lone one across it, a row that spanned what holds it still
 * spanning it. Each column laid out so again in its width, words as tall as they come out, pictures their shape,
 * headings smaller on a phone. An arranged layer keeps its arrangement, which places its own at the width it is given.
 * Its boxes in what holds each, and how tall the page comes out — what a page narrowed in place (`updatePage`) and the
 * builder's "Tablet and phone" copies are laid out by.
 */
export const sketchReflowed = (
  page: SketchPage,
  width: number
): { boxes: Record<string, SketchBox>; sizes: Record<string, number>; height: number } => {
  const placed = placeNodes(page);
  const boxes: Record<string, SketchBox> = {};
  const sizes: Record<string, number> = {};

  // A thing put at (x, y) of what holds it, `w` wide: how tall it comes out.
  const place = (node: SketchNode, x: number, y: number, w: number): number => {
    const size = sizeOn(node, w);
    if (size !== undefined) {
      sizes[node.id] = size;
    }

    // An arranged layer places its own members at any width (`arrange`): it is only as tall as they come out at it.
    const height =
      node.type !== 'layer'
        ? heightAt(node, w, size)
        : node.arrangement.mode === 'free'
          ? fold(node, w)
          : (arrangedHeight(page, node, w) ?? node.box.height);
    boxes[node.id] = { ...node.box, x: Math.round(x), y: Math.round(y), width: Math.round(w), height };

    return height;
  };

  // A thing of a row, or a column of several, put at (x, y) of what holds it — a column's members each where the
  // column lays them out.
  const put = (item: Item, x: number, y: number, w: number, origin: { x: number; y: number }): number =>
    item.node
      ? place(item.node, origin.x + x, origin.y + y, w)
      : arrange(
          item.members.map(member => ({
            ...member,
            box: { ...member.box, x: member.box.x - item.box.x, y: member.box.y - item.box.y }
          })),
          { width: item.box.width, height: item.box.height },
          w,
          0,
          { x: origin.x + x, y: origin.y + y }
        );

  // A region's members laid out at its new width, `side` kept at each side when what has no room is wrapped: how tall
  // they come out. Their boxes are in the region's own coordinates, put at `origin` of what holds them.
  const arrange = (
    members: readonly Member[],
    from: { width: number; height: number },
    to: number,
    side: number,
    origin: { x: number; y: number }
  ): number => {
    const ratio = to / Math.max(1, from.width);
    const room = to - side * 2;
    const riders = hostsOf(members);
    let before = 0;
    let after = 0;
    for (const row of rowsOf(members.filter(member => !riders.has(member)))) {
      const top = Math.min(...row.map(member => member.box.y));
      const at = after + (top - before);
      const items = columnsOf(row);
      const fits =
        // What overlaps in both ways — words over a picture — keeps its places, grown or shrunk with the page.
        (items.length === 1 && row.length > 1) ||
        items.every(item => item.box.width <= SMALL || item.box.width * ratio >= Math.min(narrowestOf(item), room));
      let reach = at;
      if (fits) {
        const each: Item[] =
          items.length === 1 && row.length > 1 ? row.map(member => ({ ...member, members: [member] })) : items;
        for (const item of each) {
          const small = item.box.width <= SMALL;
          const w = small ? item.box.width : item.box.width * ratio;
          const x = small ? (item.box.x + item.box.width / 2) * ratio - w / 2 : item.box.x * ratio;
          const y = at + item.box.y - top;
          reach = Math.max(reach, y + put(item, Math.max(0, Math.min(x, to - w)), y, w, origin));
        }
      } else {
        reach = wrapped(items, at, { from: from.width, to, side, room, ratio }, (item, x, y, w) =>
          put(item, x, y, w, origin)
        );
      }

      before = Math.max(...row.map(member => member.box.y + member.box.height));
      after = reach;
    }

    // Each rider where it sat on what it rides, grown or shrunk with it.
    for (const [rider, host] of riders) {
      const moved = Object.hasOwn(boxes, host.node.id) ? boxes[host.node.id] : undefined;
      if (moved) {
        const scale = moved.width / Math.max(1, host.box.width);
        const w = Math.min(rider.box.width * scale, to);
        const x = Math.max(moved.x, Math.min(moved.x + (rider.box.x - host.box.x) * scale, origin.x + to - w));
        const tall = place(rider.node, x, moved.y + (rider.box.y - host.box.y) * scale, w);
        // Never past the foot of what it rides, where it would cover what comes under it.
        const placed = boxes[rider.node.id];
        boxes[rider.node.id] = {
          ...placed,
          y: Math.round(Math.max(moved.y, Math.min(placed.y, moved.y + moved.height - tall)))
        };
      }
    }

    // What it kept under what it holds, it keeps.
    return Math.max(1, Math.round(after + Math.max(0, from.height - before)));
  };

  // A layer's members laid out at its new width, as much room kept at its sides as it left — as far as a card's padding.
  const fold = (layer: SketchNode, to: number): number => {
    const from = Object.hasOwn(placed, layer.id) ? placed[layer.id] : layer.box;
    const members = childrenOf(page, layer.id).flatMap(node =>
      Object.hasOwn(placed, node.id)
        ? [{ node, box: { ...placed[node.id], x: placed[node.id].x - from.x, y: placed[node.id].y - from.y } }]
        : []
    );
    const nearest = members.length === 0 ? 0 : Math.min(...members.map(member => member.box.x));

    return arrange(members, from, to, Math.min(32, Math.max(0, nearest)), { x: 0, y: 0 });
  };

  const members = childrenOf(page, page.id).flatMap(node =>
    Object.hasOwn(placed, node.id) ? [{ node, box: placed[node.id] }] : []
  );
  const height = arrange(members, page, width, width >= 700 ? 40 : 20, { x: 0, y: 0 });

  return { boxes, sizes, height };
};

/**
 * A row with no room side by side laid out as words wrap: each as narrow as it may be, the next on the line while it
 * fits, else on the next line — of one width sharing their line, a lone one across it (a button its own width), a line
 * that spanned what holds it still spanning it. How far down the last line reaches.
 */
const wrapped = (
  items: readonly Item[],
  at: number,
  { from, to, side, room, ratio }: { from: number; to: number; side: number; room: number; ratio: number },
  put: (item: Item, x: number, y: number, width: number) => number
): number => {
  const widthOf = (item: Item) =>
    item.box.width <= SMALL ? item.box.width : Math.min(room, Math.max(item.box.width * ratio, narrowestOf(item)));
  const lines: Item[][] = [];
  const widths = items.map(widthOf);
  // Cards of one kind — of one width, none a button — share their lines evenly, as a grid does: four that no longer
  // fit three to a line are two and two, never three and one across the page.
  const alikeRow =
    items.length > 1 &&
    items.every(item => item.box.width > SMALL && !keepsWidth(item)) &&
    Math.max(...widths) <= Math.min(...widths) * 1.2;
  if (alikeRow) {
    const most = Math.max(1, Math.floor((room + STACK_GAP) / (Math.max(...widths) + STACK_GAP)));
    const per = Math.ceil(items.length / Math.ceil(items.length / most));
    for (let start = 0; start < items.length; start += per) {
      lines.push(items.slice(start, start + per));
    }
  } else {
    let used = Infinity;
    for (const item of items) {
      const w = widthOf(item);
      const line = lines.at(-1);
      if (line && used + STACK_GAP + w <= room) {
        line.push(item);
        used += STACK_GAP + w;
      } else {
        lines.push([item]);
        used = w;
      }
    }
  }

  const perLine = lines[0].length;
  const left = Math.min(...items.map(item => item.box.x));
  const right = Math.max(...items.map(item => item.box.x + item.box.width));
  const spanned = right - left >= from * 0.7;
  const centred = Math.abs((left + right) / 2 - from / 2) < from * 0.05;
  let top = at;
  let reach = at;
  for (const line of lines) {
    const own = line.map(widthOf);
    const alike = alikeRow;
    // Alone on its line, what was wide (half what holds it, or 240) spans it; what was small — an avatar, a price —
    // keeps its size.
    const lone = !alikeRow && line.length === 1 && line[0].box.width >= Math.min(from / 2, 240) && !keepsWidth(line[0]);
    // Every line of a row of cards as wide as its first: the last, shorter, keeps the grid's columns.
    const shared = (room - STACK_GAP * (perLine - 1)) / perLine;
    const sized = line.map((_, index) => (alike ? shared : lone ? room : own[index]));
    const total = sized.reduce((sum, w) => sum + w, 0) + STACK_GAP * (line.length - 1);
    // What spanned its holder spreads across it, what sat in its middle stays there, the rest from its side.
    const between = spanned && line.length > 1 && !alike ? (room - total) / (line.length - 1) + STACK_GAP : STACK_GAP;
    let x = centred && !spanned ? (to - total) / 2 : side;
    let lineReach = top;
    line.forEach((item, index) => {
      lineReach = Math.max(lineReach, top + put(item, x, top, sized[index]));
      x += sized[index] + between;
    });
    reach = lineReach;
    top = lineReach + STACK_GAP;
  }

  return reach;
};
