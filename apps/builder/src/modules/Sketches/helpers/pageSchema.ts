import { childrenOf, isPaintValue, placeNodes, sketchWordsCss } from '@plitzi/sdk-shared/sketch';

import { HAND_FONT_FACES } from './handFont';
import { draftGround, pencilLineCss, wireframeCss } from './wireframe';

import type { Element } from '@plitzi/sdk-shared';
import type { SketchFidelity, SketchLook, SketchNode, SketchObject, SketchPage } from '@plitzi/sdk-shared/sketch';

/** What an element kind starts with, as its declaration says (`ComponentContext.componentDefinitions`). */
export type ElementDefaults = { label?: string; attributes?: Record<string, unknown> };

/** The element type each kind of object is drawn as: a layer and a shape are containers their look paints. */
export const ELEMENT_TYPE_OF: Readonly<Record<SketchObject['kind'] | 'layer', string>> = {
  layer: 'container',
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

/** An element's name: what the document and the page's markup (`data-plitzi-el`) know it by. */
const NAME = /^[A-Za-z][A-Za-z0-9_-]*$/;

/** A value written into the page's CSS as it is: only what a colour, a size or a shadow is made of. */
const SAFE_VALUE = /^[#(),.%\w\s-]+$/;

const safe = (value: string | undefined): string | undefined =>
  value !== undefined && value.trim() !== '' && SAFE_VALUE.test(value) ? value.trim() : undefined;

/** A colour as CSS: a token of the space as its variable (`var(--primary)`), a value as it is. */
export const paintCss = (paint: string | undefined): string | undefined => {
  const value = safe(paint);
  if (value === undefined) {
    return undefined;
  }

  return isPaintValue(value) ? value : `var(--${value})`;
};

/** A look as CSS declarations: colours and shadows by the space's names, the rest as written. */
const lookCss = (look: SketchLook): string[] => {
  const rules: string[] = [];
  const push = (property: string, value: string | undefined) => {
    if (value !== undefined) {
      rules.push(`${property}:${value}`);
    }
  };
  push('background', paintCss(look.fill));
  push('color', paintCss(look.color));
  const font = safe(look.font);
  push('font-family', font === undefined ? undefined : `var(--${font}, "${font}")`);
  push('font-size', look.fontSize === undefined ? undefined : `${String(look.fontSize)}px`);
  push('font-weight', look.fontWeight === undefined ? undefined : String(look.fontWeight));
  push('line-height', look.lineHeight === undefined ? undefined : String(look.lineHeight));
  push('text-align', look.textAlign);
  push('border-radius', look.radius === undefined ? undefined : `${String(look.radius)}px`);
  if (look.border) {
    push('border', `${String(look.border.width)}px solid ${paintCss(look.border.color) ?? 'currentColor'}`);
  }

  const shadow = safe(look.shadow);
  push('box-shadow', shadow === undefined ? undefined : /\d/.test(shadow) ? shadow : `var(--${shadow})`);
  push('opacity', look.opacity === undefined ? undefined : String(look.opacity));

  return rules;
};

/** What an object says or shows, as its element's attributes. */
const attributesOf = (
  object: SketchObject,
  pictureUrl: (id: string) => string | undefined
): Record<string, unknown> => {
  switch (object.kind) {
    case 'heading':
      return { content: object.text ?? '', subType: 'h2' };
    case 'text':
    case 'button':
      return { content: object.text ?? '' };
    case 'link':
      return { content: object.text ?? '', href: '#' };
    case 'icon':
      return { icon: object.text ?? 'fas fa-star' };
    case 'input':
      return { subType: 'text', label: object.text ?? '', placeholder: object.placeholder ?? '' };
    case 'image':
      return {
        src: (object.picture ? (pictureUrl(object.picture.id) ?? object.picture.preview) : object.src) ?? '',
        alt: object.alt ?? ''
      };
    case 'component':
      return object.component
        ? { referenceType: 'component', referenceId: object.component.id, ...object.component.props }
        : {};
    case 'shape':
      return {};
  }
};

/**
 * How a layer or an object is painted on a page drawn as `fidelity` — its looks on a design, greys on a wireframe — as
 * CSS declarations: what a drag's copy takes over a page drawn the other way from its own.
 */
export const paintOf = (page: SketchPage, node: SketchNode, fidelity: SketchFidelity): string[] =>
  fidelity === 'design' ? lookCss(node.look) : wireframeCss(page, node, fidelity);

/** A page as the space's own elements: the tree the canvas draws, and the CSS that places and paints each. */
export type PageSchema = { rootId: string; flat: Record<string, Element>; css: string };

/** Every visible node of a page in the order it is drawn: bottom first, a layer's members right after it. */
export const drawOrderOf = (page: Pick<SketchPage, 'id' | 'nodes'>): SketchNode[] => {
  const order: SketchNode[] = [];
  const seen = new Set<string>();
  const walk = (parentId: string) => {
    for (const child of childrenOf(page, parentId)) {
      if (seen.has(child.id) || child.hidden) {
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

/**
 * A page of a sketch as a tree of the space's elements — a container at the page's size, each layer and object in it
 * where the page places it, in the order it is drawn — and the CSS that puts each there over what its classes say,
 * paints its look with the space's tokens and gives the page its tries. A node whose name its markup cannot carry is
 * left out: a name is what its markup and its CSS find it by.
 */
export const pageSchemaOf = (
  page: SketchPage,
  defaultsOf: (type: string) => ElementDefaults | undefined,
  pictureUrl: (id: string) => string | undefined = () => undefined
): PageSchema => {
  const rootId = page.id;
  const placed = placeNodes(page);
  const order = drawOrderOf(page).filter(node => NAME.test(node.id) && node.id !== rootId);
  const rootDefaults = defaultsOf('container');
  const flat: Record<string, Element> = {
    [rootId]: {
      id: rootId,
      attributes: { ...rootDefaults?.attributes },
      definition: {
        type: 'container',
        label: page.title,
        rootId,
        items: order.map(node => node.id),
        styleSelectors: { base: '' }
      }
    }
  };
  const draft = page.fidelity === undefined || page.fidelity === 'design' ? undefined : page.fidelity;
  // A draft tries nothing: it is drawn in greys or pencil, whatever the tokens are.
  const tries = Object.entries(draft ? {} : page.tries)
    .map(([name, value]) => [name, safe(value)] as const)
    .filter(([name, value]) => NAME.test(name) && value !== undefined)
    .map(([name, value]) => `--${name}:${value ?? ''}`);
  const css = [
    `[data-plitzi-el="${rootId}"]{${[
      'position:relative',
      `width:${String(page.width)}px`,
      `height:${String(page.height)}px`,
      'overflow:hidden',
      'margin:0',
      draft ? `background:${draftGround(draft)}` : '',
      // Nothing of a draft in colour — the space's components, a word's emoji — but what its hand draws.
      draft ? 'filter:grayscale(1)' : ''
    ]
      .filter(Boolean)
      .map(rule => `${rule}!important`)
      .concat(tries)
      .join(';')}}`
  ];

  if (draft === 'hand-drawn') {
    css.push(HAND_FONT_FACES);
  }

  order.forEach((node, index) => {
    const type = node.type === 'layer' ? ELEMENT_TYPE_OF.layer : ELEMENT_TYPE_OF[node.kind];
    const defaults = defaultsOf(type);
    flat[node.id] = {
      id: node.id,
      attributes: { ...defaults?.attributes, ...(node.type === 'object' ? attributesOf(node, pictureUrl) : {}) },
      definition: {
        type,
        label: node.name ?? defaults?.label ?? type,
        rootId,
        parentId: rootId,
        items: [],
        styleSelectors: { base: node.type === 'object' ? (node.classes ?? []).join(' ') : '' }
      }
    };
    const box = placed[node.id];
    const rules = [
      'position:absolute',
      `left:${String(box.x)}px`,
      `top:${String(box.y)}px`,
      `width:${String(box.width)}px`,
      `height:${String(box.height)}px`,
      'margin:0',
      'box-sizing:border-box',
      `z-index:${String(index + 1)}`,
      box.rotation === 0 ? '' : `transform:rotate(${String(box.rotation)}deg)`,
      node.type === 'object' && node.kind === 'image' ? 'object-fit:cover' : '',
      node.type === 'object' && node.shape === 'ellipse' ? 'border-radius:50%' : '',
      ...(draft ? wireframeCss(page, node, draft, true) : lookCss(node.look)),
      ...Object.entries(node.type === 'object' ? sketchWordsCss(node) : {}).map(
        ([property, value]) => `${property}:${value}`
      )
    ];
    css.push(
      `[data-plitzi-el="${node.id}"]{${rules
        .filter(Boolean)
        .map(rule => `${rule}!important`)
        .join(';')}}`
    );
    const lines = draft === 'hand-drawn' ? pencilLineCss(node) : undefined;
    if (lines) {
      css.push(`[data-plitzi-el="${node.id}"]::before{${lines.before.map(rule => `${rule}!important`).join(';')}}`);
      css.push(`[data-plitzi-el="${node.id}"]::after{${lines.after.map(rule => `${rule}!important`).join(';')}}`);
    }
  });

  return { rootId, flat, css: css.join('\n') };
};
