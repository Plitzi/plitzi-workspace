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

/**
 * A hand-drawn draft's ink and paper — one set in both schemes, as a wireframe's greys: black ink on cream paper ruled
 * with dots, as the sketches drawn on a pad that designers start from.
 */
export const HAND_DRAWN = {
  paper: '#fffdf8',
  dots: '#d8d3c4',
  line: '#222222',
  fill: '#ffffff',
  ink: '#1f1f1f',
  muted: '#555555',
  hatch: 'rgb(34 34 34 / 0.28)'
} as const;

const FONT = 'font-family:ui-sans-serif,system-ui,sans-serif';

/** Handwriting, from what each system has: a font of the space would read as a design. */
const HAND = `font-family:'Balsamiq Sans','Excalifont','Comic Neue','Chalkboard SE','Comic Sans MS','Segoe Print','Marker Felt',cursive`;

/** A line drawn by hand: never quite straight, its corners never quite round. */
const ROUGH_CORNERS = 'border-radius:255px 15px 225px 15px/15px 225px 15px 255px';
const ROUGH = [`border:2px solid ${HAND_DRAWN.line}`, ROUGH_CORNERS];

/** What is filled, drawn as a hand fills it: diagonal strokes, the paper between them. */
const HATCH = `repeating-linear-gradient(-45deg,${HAND_DRAWN.hatch} 0 1.5px,transparent 1.5px 7px)`;

/**
 * The pencils a hand-drawn page's lines go through: noise that moves each point of a line a little, as a hand does
 * (`feTurbulence` into `feDisplacementMap`, a small scale so a line wobbles and never breaks) — two, so a line drawn
 * twice is never drawn the same way.
 */
export const PENCIL_FILTER_ID = 'plitzi-sketch-pencil';
export const SECOND_PENCIL_FILTER_ID = 'plitzi-sketch-pencil-2';

const PENCILS = [
  { id: PENCIL_FILTER_ID, frequency: '0.03', seed: '7', scale: '3' },
  { id: SECOND_PENCIL_FILTER_ID, frequency: '0.045', seed: '23', scale: '2.5' }
] as const;

/** The pencils put in a page's frame once — a filter is found by its id in the document that draws with it. */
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
  for (const pencil of PENCILS) {
    const filter = doc.createElementNS(ns, 'filter');
    filter.setAttribute('id', pencil.id);
    filter.setAttribute('x', '-5%');
    filter.setAttribute('y', '-5%');
    filter.setAttribute('width', '110%');
    filter.setAttribute('height', '110%');
    const noise = doc.createElementNS(ns, 'feTurbulence');
    noise.setAttribute('type', 'fractalNoise');
    noise.setAttribute('baseFrequency', pencil.frequency);
    noise.setAttribute('numOctaves', '2');
    noise.setAttribute('seed', pencil.seed);
    noise.setAttribute('result', 'noise');
    const moved = doc.createElementNS(ns, 'feDisplacementMap');
    moved.setAttribute('in', 'SourceGraphic');
    moved.setAttribute('in2', 'noise');
    moved.setAttribute('scale', pencil.scale);
    moved.setAttribute('xChannelSelector', 'R');
    moved.setAttribute('yChannelSelector', 'G');
    filter.append(noise, moved);
    svg.append(filter);
  }

  doc.body.append(svg);
};

/** A hand-drawn thing's corners: an ellipse stays round, the rest are never quite so. */
const cornersOf = (node: SketchNode): string =>
  node.type === 'object' && node.shape === 'ellipse' ? 'border-radius:50%' : ROUGH_CORNERS;

/**
 * What of a hand-drawn page has an outline drawn apart: a filled layer, a button, a field, a shape, a component — a
 * picture is an element that holds nothing, so its outline is its own.
 */
const outlined = (node: SketchNode): boolean =>
  node.type === 'layer'
    ? node.look.fill !== undefined
    : node.kind === 'button' || node.kind === 'input' || node.kind === 'shape' || node.kind === 'component';

/**
 * A hand-drawn layer's or object's outline drawn apart from it, so its words stay as they are written: drawn twice, as
 * a hand does — a firm line through one pencil (its `::before`), and a lighter one through the other, a little off and
 * past the corners (its `::after`) — or nothing for what has no outline.
 */
export const pencilLineCss = (node: SketchNode): { before: string[]; after: string[] } | undefined => {
  if (!outlined(node)) {
    return undefined;
  }

  const corners = cornersOf(node);
  const round = corners === 'border-radius:50%';

  return {
    before: [
      "content:''",
      'position:absolute',
      'inset:0',
      `border:2px solid ${HAND_DRAWN.line}`,
      corners,
      `filter:url(#${PENCIL_FILTER_ID})`,
      'pointer-events:none'
    ],
    after: [
      "content:''",
      'position:absolute',
      'inset:-3px -2px -2px -3px',
      `border:1.2px solid ${HAND_DRAWN.line}`,
      round ? corners : 'border-radius:15px 225px 15px 255px/255px 15px 225px 15px',
      'opacity:0.7',
      'transform:rotate(-0.5deg)',
      `filter:url(#${SECOND_PENCIL_FILTER_ID})`,
      'pointer-events:none'
    ]
  };
};

/** A small turn, the same each time for one thing, as nothing a hand draws sits quite straight: half a degree at most. */
const tiltOf = (node: SketchNode): string => {
  let hash = 0;
  for (const letter of node.id) {
    hash = (hash * 31 + (letter.codePointAt(0) ?? 0)) % 997;
  }

  return `transform:rotate(${((hash % 11) / 10 - 0.5).toFixed(1)}deg)`;
};

/** A picture's place, crossed: a grey box with an X, its picture itself out of sight. */
const CROSSED = [
  `background:linear-gradient(to top right,transparent calc(50% - 1px),${WIREFRAME_GREYS.strong},transparent calc(50% + 1px)),linear-gradient(to bottom right,transparent calc(50% - 1px),${WIREFRAME_GREYS.strong},transparent calc(50% + 1px)),${WIREFRAME_GREYS.fill}`,
  'object-position:-99999px 0',
  `border:1px solid ${WIREFRAME_GREYS.strong}`
];

/** A picture's place drawn by hand: a white box with an X in ink, as on every sketched page. */
const CROSSED_BY_HAND = [
  `background:linear-gradient(to top right,transparent calc(50% - 1px),${HAND_DRAWN.line},transparent calc(50% + 1px)),linear-gradient(to bottom right,transparent calc(50% - 1px),${HAND_DRAWN.line},transparent calc(50% + 1px)),${HAND_DRAWN.fill}`,
  'object-position:-99999px 0'
];

/**
 * How a layer or an object of a hand-drawn draft is painted: pencil lines that are never quite straight, handwriting,
 * paper — its size, weight, leading and alignment kept, which are structure.
 */
const handDrawnCss = (node: SketchNode, linesApart: boolean): string[] => {
  // Its line drawn apart (`pencilLineCss`): its own box keeps only the shape its line goes round.
  const corners = cornersOf(node);
  const rough = linesApart ? ['border:none', corners] : [`border:2px solid ${HAND_DRAWN.line}`, corners];
  // A thing drawn on its own sits a little askew; a layer stays straight, what it holds being drawn apart from it.
  const tilt = node.box.rotation === 0 ? [tiltOf(node)] : [];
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
      return [...type, `color:${HAND_DRAWN.ink}`, 'background:transparent'];
    case 'link':
      return [
        ...type,
        `color:${HAND_DRAWN.ink}`,
        'background:transparent',
        'text-decoration:underline wavy',
        'text-decoration-thickness:1.5px',
        'text-underline-offset:4px'
      ];
    case 'text':
      return [...type, `color:${HAND_DRAWN.muted}`, 'background:transparent'];
    case 'button':
      return [
        ...type,
        `color:${HAND_DRAWN.ink}`,
        `background:${HATCH},${HAND_DRAWN.fill}`,
        'box-shadow:none',
        ...rough,
        ...tilt
      ];
    case 'input':
      return [...type, `color:${HAND_DRAWN.muted}`, `background:${HAND_DRAWN.fill}`, ...rough];
    case 'image':
      return [...CROSSED_BY_HAND, ...ROUGH, ...(linesApart ? [`filter:url(#${PENCIL_FILTER_ID})`] : []), ...tilt];
    case 'shape':
      return [`background:${HATCH},${HAND_DRAWN.fill}`, ...rough, ...tilt];
    case 'icon':
      return [...type.filter(rule => !rule.startsWith('font-family')), `color:${HAND_DRAWN.ink}`];
    case 'component':
      return rough;
  }
};

/** A draft's ground: a wireframe's white, a hand-drawn one's paper ruled with dots. */
export const draftGround = (draft: SketchDraft): string =>
  draft === 'hand-drawn'
    ? `radial-gradient(${HAND_DRAWN.dots} 1px,transparent 1.3px) 0 0/20px 20px,${HAND_DRAWN.paper}`
    : WIREFRAME_GREYS.ground;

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
      // Its glyph's own font kept: only its size and its grey.
      return [...type.filter(rule => !rule.startsWith('font-family')), `color:${WIREFRAME_GREYS.muted}`];
    case 'component':
      // The space's own component, drawn as it is — the page's grey takes its colour away.
      return radius;
  }
};
