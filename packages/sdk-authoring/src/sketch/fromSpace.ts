import type { Element } from '@plitzi/sdk-shared';
import type {
  SketchArrangement,
  SketchLook,
  SketchNode,
  SketchObject,
  SketchObjectKind
} from '@plitzi/sdk-shared/sketch';

/**
 * A page of the space, or a part of one, drawn into a sketch: each container a
 * layer, each element an object where the page's render put it, a stack kept as an arranged layer, the space's pictures
 * and classes as they are. Every node keeps its element's id, so what changes on the sketch can be told from what was
 * taken and written back.
 */

/** An element as the space's render drew it: its box from the top-left of what is taken, how it looks and stacks. */
export type SpaceMeasure = {
  box: { x: number; y: number; width: number; height: number };
  look?: SketchLook;
  /** How a container places what it holds, read off its render: a flex or grid stack, or free. */
  arrangement?: SketchArrangement;
  /** The words as drawn: what a sketch shows where the element's words are bound (`{{ props.title }}`). */
  text?: string;
};

export type SketchFromSpace = {
  nodes: SketchNode[];
  width: number;
  height: number;
  /** Elements not drawn — not rendered, or hidden — left out. */
  skipped: string[];
};

const KIND_OF_TYPE: Readonly<Record<string, SketchObjectKind>> = {
  heading: 'heading',
  text: 'text',
  paragraph: 'text',
  button: 'button',
  link: 'link',
  image: 'image',
  fontAwesome: 'icon',
  formControl: 'input',
  reference: 'component'
};

const words = (value: unknown): string | undefined => (typeof value === 'string' && value !== '' ? value : undefined);

/** Whether an attribute's value is bound to data — a component's prop, a variable — rather than words of its own. */
export const isBoundWords = (value: unknown): boolean => typeof value === 'string' && value.includes('{{');

/** The space's classes an element wears, as its base selector lists them. */
const classesOf = (element: Element): string[] =>
  element.definition.styleSelectors.base.split(/\s+/).filter(name => name !== '');

const objectOf = (
  element: Element,
  base: Omit<SketchObject, 'kind' | 'type' | 'look'>,
  look: SketchLook,
  drawn?: string
): SketchObject => {
  const { attributes } = element;
  const known = Object.hasOwn(KIND_OF_TYPE, element.definition.type);
  const kind: SketchObjectKind = known ? KIND_OF_TYPE[element.definition.type] : 'shape';
  const object: SketchObject = { ...base, type: 'object', kind, look };
  const own = kind === 'icon' ? attributes.icon : kind === 'input' ? attributes.label : attributes.content;
  // A sketch is static: words bound to data are drawn as the canvas showed them.
  const text = isBoundWords(own) ? words(drawn?.trim()) : words(own);
  const classes = classesOf(element);

  return {
    ...object,
    ...(text ? { text } : {}),
    ...(kind === 'input' && words(attributes.placeholder) ? { placeholder: words(attributes.placeholder) } : {}),
    ...(kind === 'image' && words(attributes.src) ? { src: words(attributes.src) } : {}),
    ...(kind === 'image' && words(attributes.alt) ? { alt: words(attributes.alt) } : {}),
    ...(kind === 'component' && words(attributes.referenceId)
      ? { component: { id: String(attributes.referenceId), props: {} } }
      : {}),
    // An element no kind draws keeps its type in its name: it reads as what it is, and is kept as it is if unchanged.
    ...(known ? {} : { name: element.definition.label || element.definition.type }),
    ...(classes.length > 0 ? { classes } : {})
  };
};

/** A page or a container of the space, as a sketch page's layers and objects. */
export const sketchNodesFromSpace = ({
  flat,
  rootId,
  pageId,
  measured
}: {
  flat: Readonly<Record<string, Element>>;
  /** The page, or the container taken. */
  rootId: string;
  /** The sketch page it is drawn into: what its top members hold on to. */
  pageId: string;
  measured: Readonly<Record<string, SpaceMeasure>>;
}): SketchFromSpace => {
  const nodes: SketchNode[] = [];
  const skipped: string[] = [];
  const visit = (elementId: string, parentId: string, parentBox: SpaceMeasure['box'], arranged: boolean): void => {
    const element = Object.hasOwn(flat, elementId) ? flat[elementId] : undefined;
    const measure = Object.hasOwn(measured, elementId) ? measured[elementId] : undefined;
    if (!element || !measure || measure.box.width <= 0 || measure.box.height <= 0) {
      skipped.push(elementId);

      return;
    }

    const items = element.definition.items ?? [];
    const base = {
      id: element.id,
      parentId,
      // A member of an arranged layer is placed by its layer: only its size is its own.
      box: {
        x: arranged ? 0 : Math.round(measure.box.x - parentBox.x),
        y: arranged ? 0 : Math.round(measure.box.y - parentBox.y),
        width: Math.round(measure.box.width),
        height: Math.round(measure.box.height),
        rotation: 0
      },
      z: nodes.filter(node => node.parentId === parentId).length + 1,
      version: 1,
      ...(element.definition.label ? { name: element.definition.label } : {})
    };
    const isLayer = items.length > 0 && !Object.hasOwn(KIND_OF_TYPE, element.definition.type);
    if (!isLayer) {
      nodes.push(objectOf(element, base, measure.look ?? {}, measure.text));

      return;
    }

    const arrangement = measure.arrangement ?? { mode: 'free' };
    nodes.push({
      ...base,
      type: 'layer',
      arrangement,
      look: measure.look ?? {}
    });
    for (const child of items) {
      visit(child, element.id, measure.box, arrangement.mode !== 'free');
    }
  };

  const root = Object.hasOwn(flat, rootId) ? flat[rootId] : undefined;
  const rootMeasure = Object.hasOwn(measured, rootId) ? measured[rootId] : undefined;
  if (!root || !rootMeasure) {
    return { nodes: [], width: 0, height: 0, skipped: [rootId] };
  }

  for (const child of root.definition.items ?? []) {
    visit(child, pageId, rootMeasure.box, false);
  }

  return {
    nodes,
    width: Math.max(320, Math.round(rootMeasure.box.width)),
    height: Math.max(200, Math.round(rootMeasure.box.height)),
    skipped
  };
};

/** A colour as the space's token of the same value names it (light scheme), or as it is. */
export const sketchPaintOf = (value: string, colors: Readonly<Record<string, string>>): string => {
  const hex = hexOf(value);
  if (!hex) {
    return value;
  }

  const named = Object.entries(colors).find(([, tokenValue]) => hexOf(tokenValue) === hex);

  return named ? named[0] : hex;
};

/** A CSS colour as `#rrggbb` (`#rrggbbaa` when not opaque), or undefined when it is not one this reads. */
const hexOf = (value: string): string | undefined => {
  const trimmed = value.trim().toLowerCase();
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(trimmed);
  if (short) {
    return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`;
  }

  if (/^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(trimmed)) {
    return trimmed.endsWith('ff') && trimmed.length === 9 ? trimmed.slice(0, 7) : trimmed;
  }

  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+%?))?\s*\)$/.exec(trimmed);
  if (!rgb) {
    return undefined;
  }

  const channel = (n: string): string => Math.min(255, Number(n)).toString(16).padStart(2, '0');
  // An unmatched group is undefined, which `at` says and indexing does not.
  const alphaText = rgb.at(4);
  const alpha =
    alphaText === undefined ? 1 : alphaText.endsWith('%') ? Number(alphaText.slice(0, -1)) / 100 : Number(alphaText);
  const opaque = `#${channel(rgb[1])}${channel(rgb[2])}${channel(rgb[3])}`;

  return alpha >= 1
    ? opaque
    : `${opaque}${Math.round(alpha * 255)
        .toString(16)
        .padStart(2, '0')}`;
};
