import { ancestorsOf } from '@plitzi/sdk-shared/sketch';

import type { SketchNode, SketchPage } from '@plitzi/sdk-shared/sketch';

/**
 * A wireframe's greys — one set in both schemes, as a page's own ground is: its structure, never the space's tokens,
 * fonts or shadows, so it reads as a draft and nothing of its looks is mistaken for the design.
 */
export const WIREFRAME_GREYS = {
  ground: '#ffffff',
  band: '#f4f4f5',
  line: '#d4d4d8',
  strong: '#a1a1aa',
  fill: '#e4e4e7',
  ink: '#27272a',
  muted: '#71717a'
} as const;

const FONT = 'font-family:ui-sans-serif,system-ui,sans-serif';

/** A picture's place, crossed: a grey box with an X, its picture itself out of sight. */
const CROSSED = [
  `background:linear-gradient(to top right,transparent calc(50% - 1px),${WIREFRAME_GREYS.strong},transparent calc(50% + 1px)),linear-gradient(to bottom right,transparent calc(50% - 1px),${WIREFRAME_GREYS.strong},transparent calc(50% + 1px)),${WIREFRAME_GREYS.fill}`,
  'object-position:-99999px 0',
  `border:1px solid ${WIREFRAME_GREYS.strong}`
];

/**
 * How a layer or an object of a wireframe is painted, as CSS declarations: its kind in greys — a heading dark, a text
 * lighter, a button and a field outlined, a picture crossed — and its size, weight, leading, alignment and corners
 * kept, which are structure. A layer that fills its ground alternates with what holds it, so a card reads on a band.
 */
export const wireframeCss = (page: SketchPage, node: SketchNode): string[] => {
  const radius = node.look.radius === undefined ? [] : [`border-radius:${String(node.look.radius)}px`];
  const type = [
    FONT,
    node.look.fontSize === undefined ? '' : `font-size:${String(node.look.fontSize)}px`,
    node.look.fontWeight === undefined ? '' : `font-weight:${String(node.look.fontWeight)}`,
    node.look.lineHeight === undefined ? '' : `line-height:${String(node.look.lineHeight)}`,
    node.look.textAlign === undefined ? '' : `text-align:${node.look.textAlign}`
  ].filter(Boolean);
  if (node.type === 'layer') {
    if (node.look.fill === undefined) {
      return radius;
    }

    const depth = ancestorsOf(page, node.id).length;

    return [
      `background:${depth % 2 === 0 ? WIREFRAME_GREYS.band : WIREFRAME_GREYS.ground}`,
      `border:1px solid ${WIREFRAME_GREYS.line}`,
      ...radius
    ];
  }

  switch (node.kind) {
    case 'heading':
      return [...type, `color:${WIREFRAME_GREYS.ink}`, 'background:transparent'];
    case 'text':
      return [...type, `color:${WIREFRAME_GREYS.muted}`, 'background:transparent'];
    case 'link':
      return [...type, `color:${WIREFRAME_GREYS.ink}`, 'text-decoration:underline', 'background:transparent'];
    case 'button':
      return [
        ...type,
        `color:${WIREFRAME_GREYS.ink}`,
        `background:${WIREFRAME_GREYS.fill}`,
        `border:1px solid ${WIREFRAME_GREYS.strong}`,
        'box-shadow:none',
        ...radius
      ];
    case 'input':
      return [
        ...type,
        `color:${WIREFRAME_GREYS.muted}`,
        `background:${WIREFRAME_GREYS.ground}`,
        `border:1px solid ${WIREFRAME_GREYS.strong}`,
        ...radius
      ];
    case 'image':
      return [...CROSSED, ...radius];
    case 'shape':
      return [`background:${WIREFRAME_GREYS.fill}`, `border:1px solid ${WIREFRAME_GREYS.line}`, ...radius];
    case 'icon':
      return [`color:${WIREFRAME_GREYS.muted}`];
    case 'component':
      // The space's own component, drawn as it is but in greys: what it holds is its own, not the sketch's.
      return ['filter:grayscale(1)', ...radius];
  }
};
