import { ancestorsOf } from '@plitzi/sdk-shared/sketch';

import type { SketchFidelity, SketchNode, SketchPage } from '@plitzi/sdk-shared/sketch';

/** A draft: a page drawn as its structure alone, in one of its two hands. */
export type SketchDraft = Exclude<SketchFidelity, 'design'>;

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

/** A hand-drawn draft's pencil and paper — one set in both schemes, as a wireframe's greys. */
export const HAND_DRAWN = {
  ground: '#fffdf8',
  line: '#3a3a3a',
  fill: '#f1efe8',
  ink: '#2b2b2b',
  muted: '#5f5f5f'
} as const;

const FONT = 'font-family:ui-sans-serif,system-ui,sans-serif';

/** Handwriting, from what each system has: a font of the space would read as a design. */
const HAND = `font-family:'Balsamiq Sans','Excalifont','Comic Neue','Chalkboard SE','Comic Sans MS','Segoe Print','Marker Felt',cursive`;

/** A line drawn by hand: never quite straight, its corners never quite round. */
const ROUGH_CORNERS = 'border-radius:255px 15px 225px 15px/15px 225px 15px 255px';
const ROUGH = [`border:2px solid ${HAND_DRAWN.line}`, ROUGH_CORNERS];

/**
 * The pencil a hand-drawn page's lines go through: noise that moves each point of a line a little, as a hand does
 * (`feTurbulence` into `feDisplacementMap`, a small scale so a line wobbles and never breaks).
 */
export const PENCIL_FILTER_ID = 'plitzi-sketch-pencil';

/** The pencil put in a page's frame once — a filter is found by its id in the document that draws with it. */
export const ensurePencil = (doc: Document): void => {
  if (doc.getElementById(PENCIL_FILTER_ID)) {
    return;
  }

  const ns = 'http://www.w3.org/2000/svg';
  const svg = doc.createElementNS(ns, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden');
  const filter = doc.createElementNS(ns, 'filter');
  filter.setAttribute('id', PENCIL_FILTER_ID);
  filter.setAttribute('x', '-5%');
  filter.setAttribute('y', '-5%');
  filter.setAttribute('width', '110%');
  filter.setAttribute('height', '110%');
  const noise = doc.createElementNS(ns, 'feTurbulence');
  noise.setAttribute('type', 'fractalNoise');
  noise.setAttribute('baseFrequency', '0.03');
  noise.setAttribute('numOctaves', '2');
  noise.setAttribute('seed', '7');
  noise.setAttribute('result', 'noise');
  const moved = doc.createElementNS(ns, 'feDisplacementMap');
  moved.setAttribute('in', 'SourceGraphic');
  moved.setAttribute('in2', 'noise');
  moved.setAttribute('scale', '3');
  moved.setAttribute('xChannelSelector', 'R');
  moved.setAttribute('yChannelSelector', 'G');
  filter.append(noise, moved);
  svg.append(filter);
  doc.body.append(svg);
};

/**
 * A hand-drawn layer's or object's outline drawn apart from it, through the pencil, so its words stay as they are
 * written: what goes into its `::before`, or nothing for what has no line.
 */
export const pencilLineCss = (node: SketchNode): string[] | undefined => {
  const drawn =
    node.type === 'layer'
      ? node.look.fill !== undefined
      : node.kind === 'button' || node.kind === 'input' || node.kind === 'shape' || node.kind === 'component';

  return drawn
    ? [
        "content:''",
        'position:absolute',
        'inset:0',
        `border:2px solid ${HAND_DRAWN.line}`,
        ROUGH_CORNERS,
        `filter:url(#${PENCIL_FILTER_ID})`,
        'pointer-events:none'
      ]
    : undefined;
};
/** A picture's place, crossed: a grey box with an X, its picture itself out of sight. */
const CROSSED = [
  `background:linear-gradient(to top right,transparent calc(50% - 1px),${WIREFRAME_GREYS.strong},transparent calc(50% + 1px)),linear-gradient(to bottom right,transparent calc(50% - 1px),${WIREFRAME_GREYS.strong},transparent calc(50% + 1px)),${WIREFRAME_GREYS.fill}`,
  'object-position:-99999px 0',
  `border:1px solid ${WIREFRAME_GREYS.strong}`
];

/** A picture's place drawn by hand: a pencil box with an X. */
const CROSSED_BY_HAND = [
  `background:linear-gradient(to top right,transparent calc(50% - 1.5px),${HAND_DRAWN.line},transparent calc(50% + 1.5px)),linear-gradient(to bottom right,transparent calc(50% - 1.5px),${HAND_DRAWN.line},transparent calc(50% + 1.5px)),${HAND_DRAWN.fill}`,
  'object-position:-99999px 0',
  ...ROUGH
];

/**
 * How a layer or an object of a hand-drawn draft is painted: pencil lines that are never quite straight, handwriting,
 * paper — its size, weight, leading and alignment kept, which are structure.
 */
const handDrawnCss = (node: SketchNode, linesApart: boolean): string[] => {
  // Its line drawn apart (`pencilLineCss`): its own box keeps only the shape its line goes round.
  const rough = linesApart ? ['border:none', ROUGH_CORNERS] : ROUGH;
  const type = [
    HAND,
    node.look.fontSize === undefined ? '' : `font-size:${String(node.look.fontSize)}px`,
    node.look.fontWeight === undefined ? '' : `font-weight:${String(node.look.fontWeight)}`,
    node.look.lineHeight === undefined ? '' : `line-height:${String(node.look.lineHeight)}`,
    node.look.textAlign === undefined ? '' : `text-align:${node.look.textAlign}`
  ].filter(Boolean);
  if (node.type === 'layer') {
    return node.look.fill === undefined ? [] : ['background:transparent', ...rough];
  }

  switch (node.kind) {
    case 'heading':
    case 'link':
      return [...type, `color:${HAND_DRAWN.ink}`, 'background:transparent'];
    case 'text':
      return [...type, `color:${HAND_DRAWN.muted}`, 'background:transparent'];
    case 'button':
      return [...type, `color:${HAND_DRAWN.ink}`, `background:${HAND_DRAWN.fill}`, 'box-shadow:none', ...rough];
    case 'input':
      return [...type, `color:${HAND_DRAWN.muted}`, `background:${HAND_DRAWN.ground}`, ...rough];
    case 'image':
      // No line of its own apart: its box and its X go through the pencil whole.
      return linesApart ? [...CROSSED_BY_HAND, `filter:url(#${PENCIL_FILTER_ID})`] : CROSSED_BY_HAND;
    case 'shape':
      return [`background:${HAND_DRAWN.fill}`, ...rough];
    case 'icon':
      return [`color:${HAND_DRAWN.ink}`];
    case 'component':
      return rough;
  }
};

/** A draft's ground: a wireframe's white, a hand-drawn one's paper. */
export const draftGround = (draft: SketchDraft): string =>
  draft === 'hand-drawn' ? HAND_DRAWN.ground : WIREFRAME_GREYS.ground;

/**
 * How a layer or an object of a wireframe is painted, as CSS declarations: its kind in greys — a heading dark, a text
 * lighter, a button and a field outlined, a picture crossed — and its size, weight, leading, alignment and corners
 * kept, which are structure. A layer that fills its ground alternates with what holds it, so a card reads on a band.
 */
export const wireframeCss = (
  page: SketchPage,
  node: SketchNode,
  draft: SketchDraft = 'wireframe',
  /** A hand-drawn page's lines drawn apart, through the pencil, as its frame draws them; a drag's copy has none. */
  linesApart = false
): string[] => {
  if (draft === 'hand-drawn') {
    return handDrawnCss(node, linesApart);
  }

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
      // The space's own component, drawn as it is — the page's grey takes its colour away.
      return radius;
  }
};
