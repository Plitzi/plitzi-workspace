import { sketchBlockPalette } from '@plitzi/sdk-authoring';

import { duplicatePage } from './commands';

import type { SketchSpace } from '@plitzi/sdk-authoring';
import type { SketchNode, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

/**
 * Another take on a page: in another colour or mirrored, made beside it to compare — or light ↔ dark, the page itself
 * switched, and switched back the same way.
 */
export type SketchVariation = 'colour' | 'inverted' | 'mirrored';

export const VARIATIONS: readonly { id: SketchVariation; label: string; what: string }[] = [
  { id: 'colour', label: 'Another colour', what: 'A copy beside it, its main colour tried in another hue' },
  {
    id: 'inverted',
    label: 'Light ↔ dark',
    what: 'This page with its ground and its words swapped — again to switch back'
  },
  { id: 'mirrored', label: 'Mirrored', what: 'A copy beside it, laid out the other way round, left to right' }
];

/**
 * A copy's title: the page's own, without what an earlier take added to it, then the take's — numbered when a page
 * of the sketch has it already: "Home — another colour", "Home — another colour 2".
 */
export const takeTitle = (title: string, label: string, titles: readonly string[]): string => {
  const takes = VARIATIONS.map(each => each.label.toLowerCase());
  let base = title;
  for (;;) {
    const cut = takes
      .map(take => new RegExp(` — ${take.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}( \\d+)?$`).exec(base))
      .find(Boolean);
    if (!cut) {
      break;
    }

    base = base.slice(0, cut.index);
  }

  const named = `${base} — ${label.toLowerCase()}`;
  let count = 1;
  let candidate = named;
  while (titles.includes(candidate)) {
    count += 1;
    candidate = `${named} ${String(count)}`;
  }

  return candidate;
};

/** Whether a page has its ground and words swapped: what light ↔ dark switches. */
export const isSwapped = (page: SketchPage, space: Pick<SketchSpace, 'colors'>): boolean => {
  const palette = sketchBlockPalette(space);

  return (
    page.tries[palette.surface] !== undefined &&
    page.tries[palette.surface] === space.colors[palette.text] &&
    page.tries[palette.text] === space.colors[palette.surface]
  );
};

/** A hex colour turned around the colour wheel by `degrees`, as light and as strong; `undefined` for any other value. */
export const turnHue = (value: string, degrees: number): string | undefined => {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim())?.[1];
  if (!hex) {
    return undefined;
  }

  const full = hex.length === 3 ? hex.replace(/./g, digit => digit + digit) : hex;
  const [r, g, b] = [0, 2, 4].map(at => parseInt(full.slice(at, at + 2), 16) / 255);
  const most = Math.max(r, g, b);
  const least = Math.min(r, g, b);
  const light = (most + least) / 2;
  const chroma = most - least;
  const saturation = chroma === 0 ? 0 : chroma / (1 - Math.abs(2 * light - 1));
  const hue =
    chroma === 0
      ? 0
      : most === r
        ? 60 * (((g - b) / chroma) % 6)
        : most === g
          ? 60 * ((b - r) / chroma + 2)
          : 60 * ((r - g) / chroma + 4);
  const turned = (((hue + degrees) % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * light - 1)) * saturation;
  const x = c * (1 - Math.abs(((turned / 60) % 2) - 1));
  const m = light - c / 2;
  const [r1, g1, b1] =
    turned < 60
      ? [c, x, 0]
      : turned < 120
        ? [x, c, 0]
        : turned < 180
          ? [0, c, x]
          : turned < 240
            ? [0, x, c]
            : turned < 300
              ? [x, 0, c]
              : [c, 0, x];

  return `#${[r1, g1, b1]
    .map(each =>
      Math.round((each + m) * 255)
        .toString(16)
        .padStart(2, '0')
    )
    .join('')}`;
};

/** What every member of what holds it is placed in, mirrored: a free one's x from the other side, a row's order turned. */
const mirrored = (page: SketchPage, nodes: readonly SketchNode[]): SketchNode[] => {
  const byId = new Map(nodes.map(node => [node.id, node]));
  const widthOf = (parentId: string): number | undefined => {
    if (parentId === page.id || !byId.has(parentId)) {
      return page.width;
    }

    const parent = byId.get(parentId);

    return parent?.type === 'layer' && parent.arrangement.mode === 'free' ? parent.box.width : undefined;
  };
  const rowOf = (parentId: string): boolean => {
    const parent = byId.get(parentId);

    return parent?.type === 'layer' && parent.arrangement.mode === 'row';
  };
  const rowOrders = new Map<string, number[]>();
  for (const node of nodes) {
    if (rowOf(node.parentId)) {
      rowOrders.set(node.parentId, [...(rowOrders.get(node.parentId) ?? []), node.z]);
    }
  }

  return nodes.map(node => {
    if (rowOf(node.parentId)) {
      // A row's members in the other order: the highest order the lowest's, and so on.
      const orders = (rowOrders.get(node.parentId) ?? []).toSorted((a, b) => a - b);
      const at = orders.indexOf(node.z);

      return { ...node, z: orders[orders.length - 1 - at] };
    }

    const room = widthOf(node.parentId);

    return room === undefined
      ? node
      : { ...node, box: { ...node.box, x: Math.round(room - node.box.x - node.box.width) } };
  });
};

/**
 * Another take on a page: a copy beside it (`duplicatePage`) with its main colour turned or its layout mirrored, or the
 * page itself switched light ↔ dark (and back) — what the space has to do it with, or why it cannot be done.
 */
export const variationOf = (
  page: SketchPage,
  variation: SketchVariation,
  space: Pick<SketchSpace, 'colors'>,
  /** The sketch's pages' titles: a copy's is never one of them. */
  titles: readonly string[] = []
): { ok: true; operations: SketchOperation[]; id: string } | { ok: false; reason: string } => {
  const label = VARIATIONS.find(each => each.id === variation)?.label ?? variation;
  const copy = duplicatePage(page, takeTitle(page.title, label, titles));
  const palette = sketchBlockPalette(space);
  const valueOf = (token: string) => page.tries[token] ?? space.colors[token];
  const tried = (tries: Record<string, string>): SketchOperation[] => [
    {
      op: 'updatePage',
      pageId: copy.id,
      tries: {
        ...Object.fromEntries(
          Object.entries(page.tries).flatMap(([token, value]) => (value === undefined ? [] : [[token, value]]))
        ),
        ...tries
      }
    }
  ];

  switch (variation) {
    case 'colour': {
      const value = Object.hasOwn(space.colors, palette.primary) ? valueOf(palette.primary) : undefined;
      const turned = value === undefined ? undefined : turnHue(value, 137);
      if (!turned) {
        return {
          ok: false,
          reason:
            value === undefined
              ? 'The space has no main colour token (primary, brand, accent) to try in another hue.'
              : `Its main colour is written as ${value}, which only a hex colour is turned from: try a value of ${palette.primary} by hand in “Try another value of”.`
        };
      }

      return { ok: true, id: copy.id, operations: [...copy.operations, ...tried({ [palette.primary]: turned })] };
    }
    case 'inverted': {
      // The page itself switched, never a copy: and switched back the same way.
      const ground = Object.hasOwn(space.colors, palette.surface) ? space.colors[palette.surface] : undefined;
      const words = Object.hasOwn(space.colors, palette.text) ? space.colors[palette.text] : undefined;
      if (ground === undefined || words === undefined) {
        return { ok: false, reason: 'The space has no ground and words tokens (background and foreground) to swap.' };
      }

      const swapped = isSwapped(page, space);

      return {
        ok: true,
        id: page.id,
        operations: [
          {
            op: 'updatePage',
            pageId: page.id,
            tries: swapped
              ? { [palette.surface]: null, [palette.text]: null }
              : { [palette.surface]: words, [palette.text]: ground }
          }
        ]
      };
    }
    case 'mirrored':
      return {
        ok: true,
        id: copy.id,
        operations: copy.operations.map(operation =>
          operation.op === 'put' ? { ...operation, nodes: mirrored(page, operation.nodes) } : operation
        )
      };
  }
};
