import type { SketchObject, SketchObjectKind, SketchPage } from '../model';
import type { Element } from '@plitzi/sdk-shared';

/** What an element kind starts with, as its declaration says (`ComponentContext.componentDefinitions`). */
export type ElementDefaults = { label?: string; attributes?: Record<string, unknown> };

/** The element type each kind of object becomes: a shape is a container its look paints. */
export const ELEMENT_TYPE_OF: Readonly<Record<SketchObjectKind, string>> = {
  heading: 'heading',
  text: 'text',
  button: 'button',
  image: 'image',
  shape: 'container'
};

/** An element's name: what the document and the page's markup (`data-plitzi-el`) know it by. */
const NAME = /^[A-Za-z][A-Za-z0-9_-]*$/;

/** A value written into the page's CSS as it is: only what a colour or a variable is made of, never a `;` or a `}`. */
const SAFE_VALUE = /^[#(),.%\w\s-]+$/;

const safe = (value: string | undefined): string | undefined =>
  value !== undefined && value.trim() !== '' && SAFE_VALUE.test(value) ? value.trim() : undefined;

/** What an object says or shows, as its element's attributes. */
const attributesOf = (object: SketchObject): Record<string, unknown> => {
  switch (object.kind) {
    case 'heading':
      return { content: object.text, subType: 'h2' };
    case 'text':
    case 'button':
      return { content: object.text };
    case 'image':
      return { src: object.text, alt: '' };
    case 'shape':
      return {};
  }
};

/** An element of the page's tree: the kind's defaults, this object's words, the space's classes it wears. */
const elementOf = (
  object: SketchObject,
  rootId: string,
  defaultsOf: (type: string) => ElementDefaults | undefined
): Element => {
  const type = ELEMENT_TYPE_OF[object.kind];
  const defaults = defaultsOf(type);

  return {
    id: object.id,
    attributes: { ...defaults?.attributes, ...attributesOf(object) },
    definition: {
      type,
      label: defaults?.label ?? type,
      rootId,
      parentId: rootId,
      items: [],
      styleSelectors: { base: object.classes.trim() }
    }
  };
};

/** One object's place and look, over whatever its classes say: the geometry always the sketch's (`!important`). */
const cssOf = (object: SketchObject): string => {
  const rules = [
    'position:absolute',
    `left:${String(object.x)}px`,
    `top:${String(object.y)}px`,
    `width:${String(object.width)}px`,
    `height:${String(object.height)}px`,
    'margin:0',
    'box-sizing:border-box',
    `z-index:${String(object.z)}`,
    object.rotation === 0 ? '' : `transform:rotate(${String(object.rotation)}deg)`,
    object.kind === 'image' ? 'object-fit:cover' : ''
  ];
  const fill = safe(object.look.fill);
  const color = safe(object.look.color);
  if (fill !== undefined) {
    rules.push(`background:${fill}`);
  }

  if (color !== undefined) {
    rules.push(`color:${color}`);
  }

  if (object.look.fontSize !== undefined) {
    rules.push(`font-size:${String(object.look.fontSize)}px`);
  }

  if (object.look.radius !== undefined) {
    rules.push(`border-radius:${String(object.look.radius)}px`);
  }

  const declarations = rules
    .filter(Boolean)
    .map(rule => `${rule}!important`)
    .join(';');

  return `[data-plitzi-el="${object.id}"]{${declarations}}`;
};

/** A page as the space's own elements: the tree the canvas draws, and the CSS that places each object. */
export type PageSchema = { rootId: string; flat: Record<string, Element>; css: string };

/**
 * A page of the sketch as a tree of the space's elements — a container at the page's size, its objects inside it — and
 * the CSS that puts each where the sketch says, over what the space's classes say of it. An object whose name the page
 * cannot carry is left out: a name is what its markup and its CSS find it by.
 */
export const pageSchemaOf = (
  page: SketchPage,
  defaultsOf: (type: string) => ElementDefaults | undefined
): PageSchema => {
  const rootId = page.id;
  const objects = page.objects.filter(object => NAME.test(object.id) && object.id !== rootId);
  const rootDefaults = defaultsOf('container');
  const root: Element = {
    id: rootId,
    attributes: { ...rootDefaults?.attributes },
    definition: {
      type: 'container',
      label: page.title,
      rootId,
      items: objects.map(object => object.id),
      styleSelectors: { base: '' }
    }
  };
  const flat: Record<string, Element> = { [rootId]: root };
  for (const object of objects) {
    flat[object.id] = elementOf(object, rootId, defaultsOf);
  }

  const rootCss = `[data-plitzi-el="${rootId}"]{${[
    'position:relative',
    `width:${String(page.width)}px`,
    `height:${String(page.height)}px`,
    'overflow:hidden',
    'margin:0'
  ]
    .map(rule => `${rule}!important`)
    .join(';')}}`;

  return { rootId, flat, css: [rootCss, ...objects.map(cssOf)].join('\n') };
};
