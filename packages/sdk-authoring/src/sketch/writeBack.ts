import { childrenOf, descendantsOf, placeNodes, sketchWordsCss } from '@plitzi/sdk-shared/sketch';

import { sketchArrangementCss, sketchFontTokensOf, sketchLookCss, sketchPageToSnippet } from './convert';
import { digest } from './digest';
import { isBoundWords } from './fromSpace';
import { sketchFieldLabelsOf } from './labels';

import type { SketchConvertOptions } from './convert';
import type { ElementSpec, SnippetSpec } from '../schema/types';
import type { CssProps } from '../style/types';
import type { Element } from '@plitzi/sdk-shared';
import type { SketchNode, SketchObject, SketchPage, SketchTaken } from '@plitzi/sdk-shared/sketch';

/**
 * A sketch's page taken from the space, written back: only what changed on the sketch, the
 * rest of the space's page kept as it is — its bindings, flows and settings with it. Each element is told from what was
 * taken by a digest of it then, and each look by how it was drawn then.
 */

/** What of an element tells it changed: its type, words and settings, and what it holds. */
const elementDigest = (element: Element): string =>
  digest({ type: element.definition.type, attributes: element.attributes, items: element.definition.items ?? [] });

/** What was taken of a page or a part, as it is recorded with the sketch's page. */
export const sketchTakenOf = (
  flat: Readonly<Record<string, Element>>,
  ids: readonly string[],
  nodes: readonly SketchNode[],
  at: number
): SketchTaken => ({
  at,
  elements: Object.fromEntries(ids.flatMap(id => (Object.hasOwn(flat, id) ? [[id, elementDigest(flat[id])]] : []))),
  looks: Object.fromEntries(nodes.map(node => [node.id, drawnAs(node)]))
});

/** How a layer or object is drawn, as what was taken records it: its look, and how a layer stacks. */
const drawnAs = (node: SketchNode): string =>
  JSON.stringify(node.type === 'layer' ? { look: node.look, arrangement: node.arrangement } : { look: node.look });

/** What changed on the space's side since it was taken: the elements changed or gone there. */
export const sketchSpaceChangedSince = (flat: Readonly<Record<string, Element>>, taken: SketchTaken): string[] =>
  Object.entries(taken.elements)
    .filter(([id, was]) => !Object.hasOwn(flat, id) || elementDigest(flat[id]) !== was)
    .map(([id]) => id);

export type SketchWriteBack = {
  /** An element's words, picture or field changed: the attributes to set. */
  attributes: { elementId: string; set: Record<string, string> }[];
  /**
   * Elements whose words are bound to data — a component's props, a variable: drawn as they rendered and never written
   * back, so a binding is never replaced by the words one place showed.
   */
  bound: string[];
  /** A look or an arrangement changed: the rules for the element's own class, `<id>--own`. */
  looks: { elementId: string; css: CssProps }[];
  /** Each container whose members changed, with them in their order now: what to move where. */
  orders: { elementId: string; items: string[] }[];
  /** New on the sketch: what to write into its container, before the element it now precedes (or last). */
  added: { parentId: string; beforeId?: string; spec: ElementSpec; classes: NonNullable<SnippetSpec['classes']> }[];
  removed: string[];
};

type WordField = 'text' | 'placeholder' | 'src' | 'alt';

/** Which of an object's fields is which attribute of its element. */
const WORD_FIELDS: Readonly<Partial<Record<SketchObject['kind'], readonly (readonly [WordField, string])[]>>> = {
  heading: [['text', 'content']],
  text: [['text', 'content']],
  button: [['text', 'content']],
  link: [['text', 'content']],
  icon: [['text', 'icon']],
  input: [
    ['text', 'label'],
    ['placeholder', 'placeholder']
  ],
  image: [
    ['src', 'src'],
    ['alt', 'alt']
  ]
};

const attributeText = (value: unknown): string =>
  typeof value === 'string' ? value : typeof value === 'number' ? String(value) : '';

/**
 * The words, picture or field an object says that its element does not — never over words bound to data. A field's
 * label drawn above it (`label`, `sketchFieldLabelsOf`) is its words, as converting made them.
 */
const attributesOf = (node: SketchObject, element: Element, label: string | undefined): Record<string, string> =>
  Object.fromEntries(
    (WORD_FIELDS[node.kind] ?? []).flatMap(([field, attribute]) => {
      const said = (field === 'text' && !node.text?.trim() ? label : undefined) ?? node[field] ?? '';
      const own = element.attributes[attribute];

      return isBoundWords(own) || said === attributeText(own) ? [] : [[attribute, said]];
    })
  );

/** Whether any of an object's fields is bound to data in its element: drawn as it rendered, never written back. */
const hasBoundWords = (node: SketchObject, element: Element): boolean =>
  (WORD_FIELDS[node.kind] ?? []).some(([, attribute]) => isBoundWords(element.attributes[attribute]));

/**
 * What to write to the space for a sketch's page taken from `rootId` (a page or a container of one): every change on
 * the sketch since it was taken, as the space's writes. Positions inside free layers are said, not written.
 */
export const sketchWriteBack = ({
  page,
  flat,
  rootId,
  taken,
  convert
}: {
  page: SketchPage;
  flat: Readonly<Record<string, Element>>;
  rootId: string;
  taken: SketchTaken;
  convert: Pick<SketchConvertOptions, 'spaceClasses' | 'spaceVariables' | 'linkTargets'>;
}): SketchWriteBack => {
  const plan: SketchWriteBack = { attributes: [], bound: [], looks: [], orders: [], added: [], removed: [] };
  // What converting made a field's label is the field's words, and no element of its own to add again.
  const fieldLabels = sketchFieldLabelsOf(page, placeNodes(page));
  const labelTexts = new Set([...fieldLabels.values()].map(text => text.id));
  const known = (id: string): boolean => Object.hasOwn(taken.elements, id) && Object.hasOwn(flat, id);
  const containerOf = (parentId: string): string => (parentId === page.id ? rootId : parentId);

  for (const id of Object.keys(taken.elements)) {
    if (id !== rootId && !Object.hasOwn(page.nodes, id) && Object.hasOwn(flat, id)) {
      plan.removed.push(id);
    }
  }

  for (const node of Object.values(page.nodes)) {
    if (!known(node.id)) {
      continue;
    }

    const element = flat[node.id];
    if (node.type === 'object') {
      if (hasBoundWords(node, element)) {
        plan.bound.push(node.id);
      }

      const set = attributesOf(node, element, fieldLabels.get(node.id)?.text);
      if (Object.keys(set).length > 0) {
        plan.attributes.push({ elementId: node.id, set });
      }
    }

    if (taken.looks[node.id] !== drawnAs(node)) {
      plan.looks.push({
        elementId: node.id,
        css: {
          ...sketchLookCss(
            node.look,
            new Set(),
            node.type === 'object' ? node.shape : undefined,
            sketchFontTokensOf(convert.spaceVariables)
          ),
          ...(node.type === 'object' ? sketchWordsCss(node) : sketchArrangementCss(node.arrangement))
        }
      });
    }
  }

  // Each container's members in their order now: written where they are not the space's already, new ones converted.
  for (const parentId of [
    page.id,
    ...Object.values(page.nodes)
      .filter(node => node.type === 'layer')
      .map(node => node.id)
  ]) {
    const container = containerOf(parentId);
    if (!Object.hasOwn(flat, container)) {
      continue;
    }

    const members = childrenOf(page, parentId).filter(member => !labelTexts.has(member.id));
    const items = members.map(member => member.id);
    members.forEach((member, index) => {
      if (known(member.id)) {
        return;
      }

      const subtree = [member, ...descendantsOf(page, member.id)];
      const alone: SketchPage = {
        ...page,
        nodes: Object.fromEntries(
          subtree.map(node => [node.id, node.id === member.id ? { ...node, parentId: page.id } : node])
        )
      };
      const { snippet } = sketchPageToSnippet(alone, {
        name: member.name ?? member.id,
        parts: ['structure', 'style', 'content', 'images', 'links'],
        layouts: { [page.id]: 'column' },
        titled: true,
        ...convert
      });
      const spec = snippet.root.children?.at(0);
      const beforeId = items.slice(index + 1).find(known);
      if (spec) {
        plan.added.push({
          parentId: container,
          ...(beforeId ? { beforeId } : {}),
          spec,
          classes: snippet.classes
        });
      }
    });

    const kept = items.filter(known);
    const was = (flat[container].definition.items ?? []).filter(id => kept.includes(id));
    if (kept.join(' ') !== was.join(' ') || kept.some(id => flat[id].definition.parentId !== container)) {
      plan.orders.push({ elementId: container, items: kept });
    }
  }

  return plan;
};
