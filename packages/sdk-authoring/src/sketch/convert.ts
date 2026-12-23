import {
  childrenOf,
  descendantsOf,
  isPaintValue,
  isSketchDraft,
  placeNodes,
  sketchWordsCss
} from '@plitzi/sdk-shared/sketch';

import { pageTitleOf, phoneArrangement } from './adapting';
import { sketchFieldLabelsOf } from './labels';
import { onClick } from '../elements/steps';
import { navigate } from '../interactions/steps';

import type { ElementSpec, SnippetSpec } from '../schema/types';
import type { CssInput, CssProps } from '../style/types';
import type { StyleVariables } from '@plitzi/sdk-shared';
import type {
  PlacedBox,
  SketchArrangement,
  SketchLook,
  SketchNode,
  SketchObject,
  SketchPage
} from '@plitzi/sdk-shared/sketch';

/**
 * A sketch's page made a part of the space — mapped, never guessed: each layer a container,
 * each object its element kind, a component its instance, the layer tree the page's tree. What is judged is how each
 * free layer places what it holds: as the person or their agent says (`layouts`), else by the rules that are sure — a
 * band of what shares a height a row, bands one under another a column — and what overlaps kept positioned. The result
 * is a snippet, written through `authorSnippet` as any, for the builder to put where the person chooses.
 */

/** What of a page converts, each part on or off; structure always (the rest hangs from it). */
export const SKETCH_CONVERT_PARTS = [
  'structure',
  'style',
  'content',
  'tries',
  'components',
  'images',
  'links',
  'comments'
] as const;

export type SketchConvertPart = (typeof SKETCH_CONVERT_PARTS)[number];

/** The parts chosen most: the layout and the look alone, or everything. */
export const SKETCH_CONVERT_PRESETS: Readonly<
  Record<'structure-and-style' | 'everything', readonly SketchConvertPart[]>
> = {
  'structure-and-style': ['structure', 'style'],
  everything: SKETCH_CONVERT_PARTS
};

/** How a free layer places what it holds, once converted. */
export type SketchLayout = 'row' | 'column' | 'grid' | 'positioned';

export type SketchConvertOptions = {
  /** The snippet's name: what the page becomes. */
  name: string;
  parts: readonly SketchConvertPart[];
  /** The layers and objects at the page's top that convert, with all they hold; none said, the whole page. */
  layers?: readonly string[];
  /** How a free layer (or the page itself, by its id) places what it holds: the person's or their agent's say. */
  layouts?: Readonly<Record<string, SketchLayout>>;
  /** The space's classes, each with its desktop rules: a look the same as one wears that class. */
  spaceClasses?: Readonly<Record<string, Readonly<Record<string, string | number>>>>;
  /** The space's tokens: the snippet carries those its looks read, so it is whole on its own and the same in the space. */
  spaceVariables?: Partial<StyleVariables>;
  /** The space's page a linked sketch page became, by the sketch page's id: a link goes there, a button navigates. */
  linkTargets?: Readonly<Record<string, string>>;
  /** The ids what it is written into already has: none of them is given again. */
  takenIds?: ReadonlySet<string>;
  /** What converts goes into a page that has its own title: no heading is made its `h1`. */
  titled?: boolean;
};

/** What of a page a draft (a wireframe, hand-drawn) never converts: how it is drawn, never looks for the space. */
export const SKETCH_DRAFT_LEFT_OUT: ReadonlySet<SketchConvertPart> = new Set(['style', 'tries']);

export type SketchConversion = {
  /** The snippet the page makes: its classes plain rules, each a look the conversion named. */
  snippet: Omit<SnippetSpec, 'classes'> & { classes: Record<string, CssProps> };
  /** The element each layer and object became. */
  elements: Record<string, string>;
  /** The classes written, each with the layers and objects that wear it — new ones, and the space's reused. */
  classes: { name: string; nodeIds: string[]; reused: boolean }[];
  /** Images left empty where a sketch's picture was, for the person to set from the space's media. */
  imagesToSet: string[];
  /** Free layers kept positioned: they will not adapt to a phone, and the review marks them. */
  positioned: string[];
  /** Links not written: to a page that does not convert with this one. */
  droppedLinks: string[];
  /** The tokens the page tries, with design tries chosen: each the person's to take into the space or leave, one by one. */
  tries: Record<string, string>;
  /** The page is a draft: its structure converted, its looks and tries left out — designed in the space after. */
  asStructure: boolean;
};

const KIND_TYPE: Readonly<Record<SketchObject['kind'], string>> = {
  heading: 'heading',
  text: 'text',
  button: 'button',
  link: 'link',
  image: 'image',
  icon: 'fontAwesome',
  input: 'formControl',
  shape: 'container',
  component: 'reference'
};

const TEXT_KINDS: ReadonlySet<SketchObject['kind']> = new Set(['heading', 'text', 'button', 'link', 'input']);

const px = (value: number): string => `${String(Math.round(value))}px`;

/** The font tokens of a space — its `custom` variables, which a sketch's `font` may name as it names a family. */
export const sketchFontTokensOf = (variables: Partial<StyleVariables> | undefined): ReadonlySet<string> =>
  new Set(Object.keys(variables?.custom ?? {}));

/** A font family as CSS writes one: a name with a space in it quoted, a generic one (`serif`) as it is. */
const familyCss = (family: string): string => (/\s/.test(family) && !/^["']/.test(family) ? `"${family}"` : family);

/**
 * A look as CSS, colours, shadows and font tokens by the space's names — each name it reads added to `tokens`. A
 * `font` the space has as a token (`fontTokens`) is `var(--name)`; any other is the family itself — written as the
 * token's bare name, `font-family: font-display` named no font at all.
 */
export const sketchLookCss = (
  look: SketchLook,
  tokens: Set<string>,
  shape?: SketchObject['shape'],
  fontTokens: ReadonlySet<string> = new Set()
): CssProps => {
  const token = (name: string): string => {
    tokens.add(name);

    return `var(--${name})`;
  };

  const paint = (value: string): string => (isPaintValue(value) ? value : token(value));
  const css: CssProps = {};
  if (look.fill !== undefined) {
    css['background-color'] = paint(look.fill);
  }

  if (look.color !== undefined) {
    css.color = paint(look.color);
  }

  if (look.font !== undefined) {
    css['font-family'] = fontTokens.has(look.font) ? token(look.font) : familyCss(look.font);
  }

  if (look.fontSize !== undefined) {
    css['font-size'] = px(look.fontSize);
  }

  if (look.fontWeight !== undefined) {
    css['font-weight'] = look.fontWeight;
  }

  if (look.lineHeight !== undefined) {
    css['line-height'] = look.lineHeight;
  }

  if (look.textAlign !== undefined) {
    css['text-align'] = look.textAlign === 'start' ? 'left' : look.textAlign === 'end' ? 'right' : 'center';
  }

  if (shape === 'ellipse') {
    css['border-radius'] = '50%';
  } else if (look.radius !== undefined) {
    css['border-radius'] = px(look.radius);
  }

  if (look.border !== undefined) {
    css.border = `${px(look.border.width)} solid ${paint(look.border.color)}`;
  }

  if (look.shadow !== undefined) {
    css['box-shadow'] = /\d/.test(look.shadow) ? look.shadow : token(look.shadow);
  }

  if (look.opacity !== undefined) {
    css.opacity = look.opacity;
  }

  return css;
};

/** How an arranged layer places what it holds, as CSS: a grid, or a flex column or row; nothing for a free one. */
export const sketchArrangementCss = (arranged: SketchArrangement): CssProps => {
  if (arranged.mode === 'grid') {
    return {
      display: 'grid',
      'grid-template-columns': `repeat(${String(arranged.columns)}, minmax(0, 1fr))`,
      gap: px(arranged.gap),
      padding: px(arranged.padding)
    };
  }

  if (arranged.mode === 'free') {
    return {};
  }

  return {
    display: 'flex',
    'flex-direction': arranged.mode,
    gap: px(arranged.gap),
    padding: px(arranged.padding),
    'align-items': arranged.align === 'start' ? 'flex-start' : arranged.align === 'end' ? 'flex-end' : arranged.align
  };
};

const slug = (words: string): string =>
  words
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/^(\d)/, 'n$1') || 'part';

/**
 * An element's classes and its own rules, as one selector takes them: the rules on top of the classes when it wears any
 * (`class: [plan-card, { … }]`), as its own css when it wears none.
 */
const styled = (classList: readonly string[], own: CssInput): Pick<ElementSpec, 'class' | 'css'> => {
  const hasOwn = Object.keys(own).length > 0;
  if (classList.length === 0) {
    return hasOwn ? { css: own } : {};
  }

  return { class: hasOwn ? [...classList, own] : classList };
};

const overlapsBoth = (a: PlacedBox, b: PlacedBox): boolean =>
  Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 1 &&
  Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 1;

/** What a free layer's members make: one band each of what shares a height, top first; within a band, left first. */
const bandsOf = (members: readonly SketchNode[], placed: Record<string, PlacedBox>): SketchNode[][] => {
  const bands: { top: number; bottom: number; members: SketchNode[] }[] = [];
  for (const member of [...members].sort((a, b) => placed[a.id].y - placed[b.id].y)) {
    const box = placed[member.id];
    const band = bands.find(each => box.y < each.bottom - 1 && box.y + box.height > each.top + 1);
    if (band) {
      band.members.push(member);
      band.bottom = Math.max(band.bottom, box.y + box.height);
    } else {
      bands.push({ top: box.y, bottom: box.y + box.height, members: [member] });
    }
  }

  return bands.map(band => [...band.members].sort((a, b) => placed[a.id].x - placed[b.id].x));
};

/** The gap a set of boxes keeps between them along an axis, rounded: what their layout is spaced by. */
const gapOf = (boxes: readonly PlacedBox[], axis: 'x' | 'y'): number => {
  const sorted = [...boxes].sort((a, b) => a[axis] - b[axis]);
  const gaps = sorted
    .slice(1)
    .map(
      (box, index) => box[axis] - (sorted[index][axis] + (axis === 'x' ? sorted[index].width : sorted[index].height))
    );
  const positive = gaps.filter(gap => gap > 0);

  return positive.length > 0 ? Math.round(positive.reduce((sum, gap) => sum + gap, 0) / positive.length) : 0;
};

/** Turns a sketch's page into a snippet of the space's elements, as `options` choose. */
export const sketchPageToSnippet = (page: SketchPage, options: SketchConvertOptions): SketchConversion => {
  const asStructure = isSketchDraft(page);
  const parts = new Set(options.parts.filter(part => !asStructure || !SKETCH_DRAFT_LEFT_OUT.has(part)));
  const placed = placeNodes(page);
  const elements: Record<string, string> = {};
  const classes = new Map<string, { css: CssProps; nodeIds: string[]; reused: boolean }>();
  const imagesToSet: string[] = [];
  const positioned: string[] = [];
  const droppedLinks: string[] = [];
  const used = new Set<string>(options.takenIds);
  const tokens = new Set<string>();
  const fontTokens = sketchFontTokensOf(options.spaceVariables);
  // The words drawn above a field are its label, never an element beside it (`sketchFieldLabelsOf`).
  const fieldLabels = sketchFieldLabelsOf(page, placed);
  const labelTexts = new Set([...fieldLabels.values()].map(text => text.id));
  let wrapperCount = 0;

  /** The class a look wears: the space's own when it is the same, one made for it otherwise, shared by the same look. */
  const classFor = (node: SketchNode, css: CssProps): string | undefined => {
    if (!parts.has('style') || Object.keys(css).length === 0) {
      return undefined;
    }

    const signature = JSON.stringify(Object.entries(css).sort(([a], [b]) => (a < b ? -1 : 1)));
    for (const [name, entry] of classes) {
      if (JSON.stringify(Object.entries(entry.css).sort(([a], [b]) => (a < b ? -1 : 1))) === signature) {
        entry.nodeIds.push(node.id);

        return name;
      }
    }

    const reused = Object.entries(options.spaceClasses ?? {}).find(
      ([, rules]) =>
        Object.keys(rules).length === Object.keys(css).length &&
        Object.entries(css).every(([property, value]) => String(rules[property]) === String(value))
    );
    if (reused) {
      classes.set(reused[0], { css, nodeIds: [node.id], reused: true });

      return reused[0];
    }

    const base = `${slug(options.name)}-${slug(node.name ?? (node.type === 'layer' ? 'layer' : node.kind))}`;
    let name = base;
    for (let n = 2; classes.has(name) || Object.hasOwn(options.spaceClasses ?? {}, name); n += 1) {
      name = `${base}-${String(n)}`;
    }

    classes.set(name, { css, nodeIds: [node.id], reused: false });

    return name;
  };

  const unique = (wanted: string): string => {
    let id = wanted;
    for (let n = 2; used.has(id); n += 1) {
      id = `${wanted}-${String(n)}`;
    }

    used.add(id);

    return id;
  };

  /** How a member sits in what holds it, by its box: a size of its own that never overflows a phone. */
  const sizeCss = (node: SketchNode, box: PlacedBox): CssProps => {
    if (node.type === 'object' && TEXT_KINDS.has(node.kind) && node.kind !== 'heading' && node.kind !== 'text') {
      return {};
    }

    const sized: CssProps = { width: '100%', 'max-width': px(box.width) };
    // A picture and a shape keep their proportion as they narrow; a layer grows with what it holds.
    if (node.type === 'object' && (node.kind === 'image' || node.kind === 'shape')) {
      sized['aspect-ratio'] = `${String(Math.round(box.width))} / ${String(Math.round(box.height))}`;
    }

    return sized;
  };

  const objectElement = (object: SketchObject, own: CssInput): ElementSpec => {
    const id = unique(object.id);
    elements[object.id] = id;
    const look = classFor(object, {
      ...sketchLookCss(object.look, tokens, object.shape, fontTokens),
      ...sketchWordsCss(object)
    });
    const target = parts.has('links') && object.linkTo ? options.linkTargets?.[object.linkTo] : undefined;
    const attributes: Record<string, unknown> = {};
    switch (object.kind) {
      case 'heading':
      case 'text':
      case 'button':
        attributes.content = object.text ?? '';
        if (object.kind === 'heading') {
          attributes.subType = object.id === title ? 'h1' : 'h2';
        }

        break;
      case 'link':
        attributes.content = object.text ?? '';
        if (target) {
          attributes.href = target;
          attributes.mode = 'page';
        }

        break;
      case 'icon':
        attributes.icon = object.text ?? 'fas fa-star';
        break;
      case 'input':
        attributes.label = object.text?.trim() ? object.text : (fieldLabels.get(object.id)?.text ?? '');
        attributes.placeholder = object.placeholder ?? '';
        break;
      case 'image':
        // A sketch's own picture never reaches the space: an empty image in its place, to set from the space's media.
        attributes.src = object.picture ? '' : (object.src ?? '');
        attributes.alt = object.alt ?? '';
        if (object.picture || !object.src) {
          imagesToSet.push(id);
        }

        break;
      case 'component':
        if (object.component) {
          attributes.referenceType = 'component';
          attributes.referenceId = object.component.id;
          Object.assign(attributes, parts.has('content') ? object.component.props : {});
        }

        break;
      case 'shape':
        break;
    }

    // A link goes to the page as its href, a button by a click that navigates; one to a page not in the space is said.
    const linked = target !== undefined && (object.kind === 'link' || object.kind === 'button');
    if (object.linkTo && !linked) {
      droppedLinks.push(object.id);
    }

    const classList = [...(object.classes ?? []), ...(look ? [look] : [])];

    return {
      type: KIND_TYPE[object.kind],
      id,
      ...(object.name ? { meta: { label: object.name } } : {}),
      attributes,
      ...(linked && object.kind === 'button'
        ? { flows: [[onClick(), navigate({ urlType: 'page', url: target })]] }
        : {}),
      ...styled(classList, own)
    };
  };

  /** A container placing `members` as its layout says: arranged as drawn, or a free layer's found or chosen one. */
  const containerOf = (
    holder: { id: string; label?: string; width: number; height: number; look: SketchLook },
    drawn: readonly SketchNode[],
    layout: SketchLayout | { arranged: Extract<SketchNode, { type: 'layer' }>['arrangement'] },
    own: CssInput,
    lookClass: string | undefined
  ): ElementSpec => {
    const css: CssInput = { ...own };
    const members = drawn.filter(member => !labelTexts.has(member.id));
    let children: ElementSpec[];
    if (typeof layout === 'object') {
      Object.assign(
        css,
        sketchArrangementCss(layout.arranged),
        phoneArrangement(
          layout.arranged,
          members.map(member => placed[member.id])
        )
      );

      children = members.map(member => nodeElement(member, sizeCss(member, placed[member.id])));
    } else if (layout === 'positioned') {
      positioned.push(holder.id);
      Object.assign(css, {
        position: 'relative',
        width: '100%',
        'max-width': px(holder.width),
        height: px(holder.height)
      });
      const origin = holder.id === page.id ? { x: 0, y: 0 } : placed[holder.id];
      children = members.map(member => {
        const box = placed[member.id];

        return nodeElement(member, {
          position: 'absolute',
          left: px(box.x - origin.x),
          top: px(box.y - origin.y),
          width: px(box.width),
          height: px(box.height),
          ...(box.rotation === 0 ? {} : { transform: `rotate(${String(box.rotation)}deg)` })
        });
      });
    } else {
      const bands = bandsOf(members, placed);
      const across = layout === 'row';
      const all = members.map(member => placed[member.id]);
      Object.assign(css, {
        display: layout === 'grid' ? 'grid' : 'flex',
        ...(layout === 'grid'
          ? {
              'grid-template-columns': `repeat(${String(Math.max(...bands.map(band => band.length)))}, minmax(0, 1fr))`
            }
          : // A row on a phone is a column: what sat side by side stacks. Each keeps the size it was drawn at.
            {
              'flex-direction': across ? { desktop: 'row', mobile: 'column' } : 'column',
              'align-items': 'flex-start'
            }),
        gap: px(gapOf(all, across ? 'x' : 'y')),
        padding: insetOf(holder, all)
      });

      if (layout === 'column' && bands.some(band => band.length > 1)) {
        children = bands.map(band => {
          if (band.length === 1) {
            return nodeElement(band[0], sizeCss(band[0], placed[band[0].id]));
          }

          wrapperCount += 1;
          const row: ElementSpec = {
            type: 'container',
            id: unique(`${holder.id}-row-${String(wrapperCount)}`),
            css: {
              display: 'flex',
              'flex-direction': { desktop: 'row', mobile: 'column' },
              gap: px(
                gapOf(
                  band.map(member => placed[member.id]),
                  'x'
                )
              )
            },
            children: band.map(member => nodeElement(member, sizeCss(member, placed[member.id])))
          };

          return row;
        });
      } else {
        children = bands.flat().map(member => nodeElement(member, sizeCss(member, placed[member.id])));
      }
    }

    return {
      type: 'container',
      id: holder.id === page.id ? unique(`${slug(options.name)}-content`) : (elements[holder.id] ?? unique(holder.id)),
      ...(holder.label ? { meta: { label: holder.label } } : {}),
      ...styled(lookClass ? [lookClass] : [], css),
      children
    };
  };

  /** What is written of what a page holds: not what is hidden, nor a sketch's picture with images left off. */
  const written = (node: SketchNode): boolean =>
    !node.hidden && (parts.has('images') || node.type !== 'object' || node.kind !== 'image' || !node.picture);

  /**
   * Where what a free holder holds starts inside it, as drawn: its top, left and bottom inset kept at desktop width, a
   * phone's own small margin there — so the page reads as drawn and does not keep a desktop's margins on a phone. A
   * page's own foot is no more than what it keeps between its sections: below them is the board it was drawn on.
   */
  const insetOf = (holder: { id: string; height: number }, boxes: readonly PlacedBox[]): CssInput[string] => {
    if (boxes.length === 0) {
      return '0';
    }

    const origin = holder.id === page.id ? { x: 0, y: 0 } : placed[holder.id];
    const top = Math.max(0, Math.min(...boxes.map(box => box.y)) - origin.y);
    const left = Math.max(0, Math.min(...boxes.map(box => box.x)) - origin.x);
    const foot = Math.max(0, holder.height - (Math.max(...boxes.map(box => box.y + box.height)) - origin.y));
    const bottom = holder.id === page.id ? Math.min(foot, gapOf(boxes, 'y')) : foot;

    return { desktop: `${px(top)} 0 ${px(bottom)} ${px(left)}`, mobile: '16px' };
  };

  /** The layout a free holder takes: the one said for it, or what the rules are sure of. */
  const layoutFor = (holderId: string, members: readonly SketchNode[]): SketchLayout => {
    const said = options.layouts?.[holderId];
    if (said) {
      return said;
    }

    const boxes = members.map(member => placed[member.id]);
    if (boxes.some((box, index) => boxes.slice(index + 1).some(other => overlapsBoth(box, other)))) {
      return 'positioned';
    }

    const bands = bandsOf(members, placed);

    return bands.length === 1 && bands[0].length > 1 ? 'row' : 'column';
  };

  function nodeElement(node: SketchNode, own: CssInput): ElementSpec {
    if (node.type === 'object') {
      return objectElement(node, own);
    }

    const id = unique(node.id);
    elements[node.id] = id;
    const members = childrenOf(page, node.id).filter(written);
    const box = placed[node.id];
    const lookClass = classFor(node, sketchLookCss(node.look, tokens, undefined, fontTokens));
    const layout = node.arrangement.mode === 'free' ? layoutFor(node.id, members) : { arranged: node.arrangement };

    return containerOf(
      {
        id: node.id,
        ...(node.name ? { label: node.name } : {}),
        width: box.width,
        height: box.height,
        look: node.look
      },
      members,
      layout,
      own,
      lookClass
    );
  }

  const chosen = new Set(options.layers ?? []);
  const top = childrenOf(page, page.id).filter(node => written(node) && (chosen.size === 0 || chosen.has(node.id)));
  const title = options.titled
    ? undefined
    : pageTitleOf(
        top.flatMap(node => [node, ...descendantsOf(page, node.id)]),
        placed
      );
  const root = containerOf(
    { id: page.id, label: options.name, width: page.width, height: page.height, look: {} },
    top,
    layoutFor(page.id, top),
    { width: '100%' },
    undefined
  );

  return {
    snippet: {
      name: options.name,
      description: `From the sketch page “${page.title}”.`,
      key: slug(options.name),
      variables: Object.fromEntries(
        Object.entries(options.spaceVariables ?? {}).flatMap(([group, values]) => {
          const read = Object.entries(values).filter(([name]) => tokens.has(name));

          return read.length > 0 ? [[group, Object.fromEntries(read)]] : [];
        })
      ),
      classes: Object.fromEntries(
        [...classes.entries()].filter(([, entry]) => !entry.reused).map(([name, entry]) => [name, entry.css])
      ),
      root
    },
    elements,
    classes: [...classes.entries()].map(([name, entry]) => ({ name, nodeIds: entry.nodeIds, reused: entry.reused })),
    imagesToSet,
    positioned,
    droppedLinks,
    tries: parts.has('tries')
      ? Object.fromEntries(
          Object.entries(page.tries).flatMap(([name, value]) => (value === undefined ? [] : [[name, value]]))
        )
      : {},
    asStructure
  };
};

/**
 * Where each of a sketch's pages already made a page of the space is now, by the sketch page's id: what a converted
 * link or button goes to. A page of the space since deleted is no place to go.
 */
export const sketchLinkTargetsOf = (
  pages: Record<string, SketchPage>,
  spacePages: ReadonlySet<string>
): Record<string, string> =>
  Object.fromEntries(
    Object.values(pages).flatMap(page =>
      page.converted?.spacePageId && spacePages.has(page.converted.spacePageId)
        ? [[page.id, page.converted.spacePageId]]
        : []
    )
  );
