import { AA_TEXT, contrastRatio, over, parseColor } from '@plitzi/sdk-shared/color';
import {
  SKETCH_LIMITS,
  ancestorsOf,
  childrenOf,
  isPaintValue,
  isSketchDraft,
  placeNodes
} from '@plitzi/sdk-shared/sketch';

import { sketchTextFits, sketchTypeOf } from './measure';

import type { SketchCode, SketchProblem } from './problems';
import type { SketchSpace } from './space';
import type { Rgba } from '@plitzi/sdk-shared/color';
import type {
  PlacedBox,
  Sketch,
  SketchNode,
  SketchObject,
  SketchObjectKind,
  SketchPage,
  SketchPaint
} from '@plitzi/sdk-shared/sketch';

/** The kinds whose words are read. */
const TEXT_KINDS: ReadonlySet<SketchObjectKind> = new Set(['heading', 'text', 'button', 'link', 'input']);

/** The kinds a person presses. */
const CONTROLS: ReadonlySet<SketchObjectKind> = new Set(['button', 'link', 'input']);

/** How small a control may be each way before it is hard to press. */
const MIN_CONTROL = 44;

/** Large words, which need only 3:1: 24px, or 18.66px bold. */
const isLarge = (size: number, weight: number | undefined): boolean =>
  size >= 24 || (size >= 18.66 && (weight ?? 400) >= 700);

/** Fonts every browser has, which no space declares. */
const GENERIC_FONTS: ReadonlySet<string> = new Set(['serif', 'sans-serif', 'monospace', 'cursive', 'system-ui']);

/** A shadow written as CSS rather than named: it has lengths. */
const isShadowValue = (shadow: string): boolean => /\d/.test(shadow) || shadow.trim() === 'none';

/** How far apart, in RGB, a colour picked by hand may be from a token before it is said to be that token. */
const NEAR_TOKEN = 6;

/** What each kind carries beyond its box, look, classes and link. */
const FIELDS: Record<SketchObjectKind, ReadonlySet<keyof SketchObject>> = {
  heading: new Set(['text']),
  text: new Set(['text']),
  button: new Set(['text']),
  link: new Set(['text']),
  icon: new Set(['text']),
  input: new Set(['text', 'placeholder']),
  image: new Set(['picture', 'src', 'alt']),
  shape: new Set(['shape']),
  component: new Set(['component'])
};

const KIND_FIELDS: readonly (keyof SketchObject)[] = [
  'text',
  'placeholder',
  'picture',
  'src',
  'alt',
  'shape',
  'component'
];

const overlap = (a: PlacedBox, b: PlacedBox): number =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

type Rect = { x: number; y: number; width: number; height: number };

const inside = (inner: Rect, outer: Rect): boolean =>
  inner.x >= outer.x - 0.5 &&
  inner.y >= outer.y - 0.5 &&
  inner.x + inner.width <= outer.x + outer.width + 0.5 &&
  inner.y + inner.height <= outer.y + outer.height + 0.5;

/** Every node of a page in the order it is drawn: bottom first, a layer's members right after it. */
const paintOrder = (page: SketchPage): SketchNode[] => {
  const order: SketchNode[] = [];
  const seen = new Set<string>();
  const walk = (parentId: string) => {
    for (const child of childrenOf(page, parentId)) {
      if (seen.has(child.id)) {
        continue;
      }

      seen.add(child.id);
      order.push(child);
      if (child.type === 'layer') {
        walk(child.id);
      }
    }
  };
  walk(page.id);

  return order;
};

/** The nearest names to one that is not there: what a refusal offers. */
const nearest = (name: string, names: Iterable<string>): string => {
  const lower = name.toLowerCase();
  const found = [...names].filter(candidate => {
    const other = candidate.toLowerCase();

    return other.includes(lower) || lower.includes(other) || other[0] === lower[0];
  });

  return found.length > 0
    ? ` — did you mean ${found
        .slice(0, 3)
        .map(item => `\`${item}\``)
        .join(', ')}?`
    : '';
};

/** Checks one page of a sketch against the space and the sketch it is in. */
export const lintSketchPage = (
  page: SketchPage,
  sketch: Pick<Sketch, 'pageIds'>,
  space: SketchSpace,
  /** The pictures the sketch keeps, by id. */
  pictures: ReadonlySet<string>
): SketchProblem[] => {
  const problems: SketchProblem[] = [];
  const say = (code: SketchCode, message: string, node?: SketchNode) => {
    const intended = node?.intents?.[code];
    problems.push({
      code,
      message,
      pageId: page.id,
      ...(node ? { nodeId: node.id } : {}),
      ...(intended ? { intended } : {})
    });
  };
  const nodes = Object.values(page.nodes);

  if (page.width < 1 || page.height < 1) {
    say('sketch-size', `page "${page.title}" is ${String(page.width)}×${String(page.height)}`);
  }

  if (page.width > SKETCH_LIMITS.surface || page.height > SKETCH_LIMITS.surface) {
    say('sketch-limit', `page "${page.title}" is larger than the sketch (${String(SKETCH_LIMITS.surface)}px each way)`);
  }

  if (nodes.length > SKETCH_LIMITS.nodesPerPage) {
    say(
      'sketch-limit',
      `page "${page.title}" holds ${String(nodes.length)} layers and objects; a page holds ${String(SKETCH_LIMITS.nodesPerPage)}`
    );
  }

  if (page.title.length > SKETCH_LIMITS.titleChars) {
    say(
      'sketch-limit',
      `the page's title is ${String(page.title.length)} characters; ${String(SKETCH_LIMITS.titleChars)} at most`
    );
  }

  const paint = (value: SketchPaint | undefined, what: string, node: SketchNode) => {
    if (value === undefined || isPaintValue(value)) {
      return;
    }

    if (!Object.hasOwn(space.colors, value)) {
      say(
        'sketch-token',
        `${what} \`${value}\` is no colour of the space${nearest(value, Object.keys(space.colors))}`,
        node
      );
    }
  };

  // What it is made of.
  for (const node of nodes) {
    const at = `${node.type} ${node.id}`;
    const parentOk =
      node.parentId === page.id ||
      (Object.hasOwn(page.nodes, node.parentId) && page.nodes[node.parentId].type === 'layer');
    const chain = ancestorsOf(page, node.id);
    const reachesPage = (chain.at(-1)?.parentId ?? node.parentId) === page.id;
    if (!parentOk || !reachesPage || node.parentId === node.id) {
      say('sketch-parent', `${at} is held by \`${node.parentId}\``, node);
    }

    if (chain.length > SKETCH_LIMITS.depth) {
      say('sketch-limit', `${at} is ${String(chain.length)} layers deep; ${String(SKETCH_LIMITS.depth)} at most`, node);
    }

    if (node.box.width < 1 || node.box.height < 1) {
      say('sketch-size', `${at} is ${String(node.box.width)}×${String(node.box.height)}`, node);
    }

    const parent = Object.hasOwn(page.nodes, node.parentId) ? page.nodes[node.parentId] : undefined;
    if (parent?.type === 'layer' && parent.arrangement.mode !== 'free' && (node.box.x !== 0 || node.box.y !== 0)) {
      say(
        'sketch-arranged-position',
        `${at} sits at (${String(node.box.x)}, ${String(node.box.y)}) in layer ${parent.id}, a ${parent.arrangement.mode}`,
        node
      );
    }

    paint(node.look.fill, `${at}'s fill`, node);
    paint(node.look.color, `${at}'s colour`, node);
    paint(node.look.border?.color, `${at}'s border`, node);
    if (node.look.font !== undefined && !space.fonts.has(node.look.font) && !GENERIC_FONTS.has(node.look.font)) {
      say(
        'sketch-token',
        `${at}'s font \`${node.look.font}\` is no font of the space${nearest(node.look.font, space.fonts)}`,
        node
      );
    }

    if (node.look.shadow !== undefined && !isShadowValue(node.look.shadow) && !space.shadows.has(node.look.shadow)) {
      say(
        'sketch-token',
        `${at}'s shadow \`${node.look.shadow}\` is no shadow of the space${nearest(node.look.shadow, space.shadows)}`,
        node
      );
    }

    if (node.type !== 'object') {
      continue;
    }

    const allowed = FIELDS[node.kind];
    for (const field of KIND_FIELDS) {
      if (node[field] !== undefined && !allowed.has(field)) {
        say('sketch-field', `${at} is a ${node.kind}, which carries no \`${field}\``, node);
      }
    }

    for (const words of [node.text, node.placeholder, node.alt]) {
      if (words !== undefined && words.includes('{{')) {
        say('sketch-data', `${at} says "${words.slice(0, 60)}"`, node);
      }

      if (words !== undefined && words.length > SKETCH_LIMITS.textChars) {
        say(
          'sketch-limit',
          `${at}'s words are ${String(words.length)} characters; ${String(SKETCH_LIMITS.textChars)} at most`,
          node
        );
      }
    }

    for (const name of node.classes ?? []) {
      if (!space.classes.has(name)) {
        say('sketch-class', `${at} wears \`${name}\`${nearest(name, space.classes)}`, node);
      }
    }

    if (node.kind === 'component') {
      const declared = node.component ? space.components[node.component.id] : undefined;
      if (!node.component || !declared) {
        say(
          'sketch-component',
          `${at} is no component of the space${node.component ? nearest(node.component.id, Object.keys(space.components)) : ''}`,
          node
        );
      } else {
        for (const prop of Object.keys(node.component.props)) {
          if (!declared.props.includes(prop)) {
            say(
              'sketch-component',
              `${at}: ${declared.label} declares no prop \`${prop}\`${nearest(prop, declared.props)}`,
              node
            );
          }
        }
      }
    }

    if (node.picture && !pictures.has(node.picture.id)) {
      say('sketch-picture', `${at} shows picture \`${node.picture.id}\``, node);
    }

    if (node.linkTo !== undefined && (node.linkTo === page.id || !sketch.pageIds.includes(node.linkTo))) {
      say('sketch-link', `${at} goes to \`${node.linkTo}\``, node);
    }
  }

  if (problems.length > 0) {
    // How a page reads is measured on what it is made of: with that wrong, its boxes say nothing true.
    return problems;
  }

  // How it reads.
  const placed = placeNodes(page);
  const order = paintOrder(page).filter(node => !node.hidden);
  const drawnAt = new Map(order.map((node, index) => [node.id, index]));
  const colorOf = (value: SketchPaint | undefined): Rgba | undefined =>
    value === undefined ? undefined : parseColor(isPaintValue(value) ? value : (space.colors[value] ?? ''));

  for (const node of order) {
    if (node.type !== 'object') {
      continue;
    }

    const at = `${node.kind} ${node.id}`;
    const box = placed[node.id];
    const parent = node.parentId === page.id ? undefined : page.nodes[node.parentId];
    const frame = parent ? placed[parent.id] : { x: 0, y: 0, width: page.width, height: page.height };
    if (!inside(box, frame)) {
      say('sketch-outside', `${at} reaches outside ${parent ? `layer ${parent.id}` : 'its page'}`, node);
    }

    if (TEXT_KINDS.has(node.kind) && node.text && !sketchTextFits(node)) {
      say(
        'sketch-text-overflow',
        `${at}'s words do not fit ${String(node.box.width)}×${String(node.box.height)}`,
        node
      );
    }

    if (CONTROLS.has(node.kind) && (box.width < MIN_CONTROL || box.height < MIN_CONTROL)) {
      say('sketch-small-control', `${at} is ${String(Math.round(box.width))}×${String(Math.round(box.height))}`, node);
    }

    if ((node.kind === 'button' || node.kind === 'link') && !node.text?.trim()) {
      say('sketch-no-words', `${at} says nothing`, node);
    }

    if (node.kind === 'image' && !node.alt?.trim()) {
      say('sketch-no-words', `${at} has no words for people who cannot see it`, node);
    }

    if (node.kind === 'image' && node.picture && (box.width > node.picture.width || box.height > node.picture.height)) {
      say(
        'sketch-blurred',
        `${at} is shown at ${String(Math.round(box.width))}×${String(Math.round(box.height))}, kept at ${String(node.picture.width)}×${String(node.picture.height)}`,
        node
      );
    }

    for (const value of [node.look.fill, node.look.color]) {
      const picked = value !== undefined && isPaintValue(value) ? parseColor(value) : undefined;
      const token = picked
        ? Object.entries(space.colors).find(([, tokenValue]) => {
            const read = parseColor(tokenValue);

            return (
              read !== undefined &&
              Math.hypot(read[0] - picked[0], read[1] - picked[1], read[2] - picked[2]) <= NEAR_TOKEN
            );
          })
        : undefined;
      if (token && value) {
        say('sketch-not-token', `${at} paints \`${value}\`, all but \`${token[0]}\``, node);
      }
    }

    if (!TEXT_KINDS.has(node.kind) || !node.text?.trim()) {
      continue;
    }

    const index = drawnAt.get(node.id) ?? 0;
    const cover = order
      .slice(index + 1)
      .find(other => other.type === 'object' && overlap(placed[other.id], box) > box.width * box.height * 0.2);
    if (cover) {
      say('sketch-covered', `${at} is under ${cover.id}`, node);
    }

    // A draft is drawn in greys or pencil, never in its looks: how they read is for when it is a design.
    const ink = isSketchDraft(page) ? undefined : colorOf(node.look.color);
    if (!ink) {
      continue;
    }

    const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2, width: 0, height: 0 };
    const own = colorOf(node.look.fill);
    const behind = [...order.slice(0, index)]
      .reverse()
      .map(other => ({ other, ground: colorOf(other.look.fill) }))
      .find(({ other, ground }) => ground !== undefined && inside(centre, placed[other.id]));
    const ground = own ?? behind?.ground;
    if (!ground) {
      continue;
    }

    const ratio = contrastRatio(over(ink, ground), ground);
    const { size } = sketchTypeOf(node);
    const needed = isLarge(size, node.look.fontWeight) ? 3 : AA_TEXT;
    if (ratio < needed) {
      say('sketch-contrast', `${at} reads at ${ratio.toFixed(1)}:1; it needs ${String(needed)}:1`, node);
    }
  }

  // How it will convert.
  for (const layer of order) {
    if (layer.type !== 'layer' || layer.arrangement.mode !== 'free') {
      continue;
    }

    // What overlaps is kept where it was drawn: the one layout the conversion cannot make adapt to a phone. What sits
    // side by side converts as a row that stacks there, and is no problem.
    const members = childrenOf(page, layer.id).filter(member => !member.hidden);
    const overlapping = members.some((first, index) =>
      members.slice(index + 1).some(second => {
        const a = placed[first.id];
        const b = placed[second.id];

        return (
          Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 1 &&
          Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 1
        );
      })
    );
    if (overlapping) {
      say(
        'sketch-positioned',
        `layer ${layer.id} holds things that overlap: they convert where they were drawn`,
        layer
      );
    }
  }

  return problems;
};

/** Checks a sketch's own parts — its pages' order, its flows, notes and references — against its pages. */
export const lintSketch = (
  sketch: Sketch,
  /** The ids of the pages kept for it. */
  pageIds: ReadonlySet<string>,
  pictures: ReadonlySet<string>
): SketchProblem[] => {
  const problems: SketchProblem[] = [];
  if (sketch.title.length > SKETCH_LIMITS.titleChars) {
    problems.push({ code: 'sketch-limit', message: `the sketch's title is ${String(sketch.title.length)} characters` });
  }

  if (sketch.pageIds.length > SKETCH_LIMITS.pagesPerSketch) {
    problems.push({
      code: 'sketch-limit',
      message: `the sketch holds ${String(sketch.pageIds.length)} pages; ${String(SKETCH_LIMITS.pagesPerSketch)} at most`
    });
  }

  for (const id of sketch.pageIds) {
    if (!pageIds.has(id)) {
      problems.push({
        code: 'sketch-page-unknown',
        message: `the sketch lists page \`${id}\`, which it does not keep`
      });
    }
  }

  for (const flow of sketch.flows) {
    for (const id of [flow.startPageId, ...flow.pageIds]) {
      if (!sketch.pageIds.includes(id)) {
        problems.push({
          code: 'sketch-link',
          message: `flow "${flow.name}" goes through \`${id}\`, no page of the sketch`
        });
      }
    }
  }

  for (const note of sketch.notes) {
    if (note.text.length > SKETCH_LIMITS.textChars) {
      problems.push({ code: 'sketch-limit', message: `note ${note.id} is ${String(note.text.length)} characters` });
    }
  }

  for (const reference of sketch.references) {
    if (!pictures.has(reference.picture.id)) {
      problems.push({
        code: 'sketch-picture',
        message: `reference ${reference.id} shows picture \`${reference.picture.id}\``
      });
    }
  }

  return problems;
};
