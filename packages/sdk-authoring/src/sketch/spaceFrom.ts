import { addComponent, documentIds, replaceWithInstance, slugifyElementId, uniqueElementId } from '@plitzi/sdk-schema';
import { slugOf } from '@plitzi/sdk-shared/helpers';
import { colorVariable } from '@plitzi/sdk-shared/style';
import { generateCache } from '@plitzi/sdk-style';

import { authorSnippet } from '../schema';
import { sketchPageToSnippet } from './convert';
import { sketchSpaceClassesOf } from './space';

import type { SketchRepeatedBlock } from './repeated';
import type { AuthorSpaceOptions } from '../schema/types';
import type { Element, Schema, Style } from '@plitzi/sdk-shared';
import type { SketchPage } from '@plitzi/sdk-shared/sketch';

/**
 * A new space from pages of a sketch: each page converted as a page is made
 * one of the space's — every part, its layouts as found, its links to the others written — on the design system of the
 * space the sketch is of (its style, its tokens with the tries taken when asked) and the components the pages use. Its
 * pictures stay empty images, to set before it is published and offered as a template.
 */

export type SketchSpaceFrom = {
  schema: Schema;
  style: Style;
  /** Each sketch page and the page of the new space it became. */
  made: { sketchPageId: string; pageId: string; slug: string }[];
  /** Images left empty, to set from the new space's media before it is published. */
  imagesToSet: number;
};

/** A page of a space as one is added to it (`SpaceAddPage`): its address, its name, what it holds. */
const pageElement = (id: string, name: string, slug: string, items: string[], first: boolean): Element => ({
  id,
  attributes: { slug, default: first, name, folder: '' },
  definition: {
    label: 'Page',
    type: 'page',
    parentId: undefined,
    rootId: id,
    items,
    styleSelectors: { base: '' }
  }
});

/** The classes a space declares, by name, at every width: what a page made of a sketch wears as they are. */
const declaredClassesOf = (style: Pick<Style, 'platform'>): string[] => [
  ...new Set(
    Object.values(style.platform).flatMap(items =>
      Object.values(items)
        .filter(item => item.type === 'class')
        .map(item => item.name)
    )
  )
];

/** The documents of a new space made of `pages`, on the design system of `source`. Refused as authoring refuses. */
export const sketchSpaceFrom = ({
  pages,
  source,
  takeTries,
  components = [],
  options = {}
}: {
  pages: readonly SketchPage[];
  source: { schema: Schema; style: Style };
  /** The tokens the pages try become the new space's: the first page that tries one decides it. */
  takeTries: boolean;
  /** Blocks repeated across the pages the person chose to make components: each one component, instances in place. */
  components?: readonly Pick<SketchRepeatedBlock, 'label' | 'occurrences'>[];
  options?: AuthorSpaceOptions;
}): SketchSpaceFrom => {
  const ids = new Set<string>();
  const slugs = new Set<string>();
  const made = pages.map(page => {
    const base = slugOf(page.title) || 'page';
    let slug = base;
    for (let index = 2; slugs.has(slug); index += 1) {
      slug = `${base}-${String(index)}`;
    }

    slugs.add(slug);
    const pageId = uniqueElementId(slugifyElementId(slug) || 'page', candidate => ids.has(candidate));
    ids.add(pageId);

    return { sketchPageId: page.id, pageId, slug };
  });
  const linkTargets = Object.fromEntries(made.map(each => [each.sketchPageId, each.pageId]));
  const declaredClasses = declaredClassesOf(source.style);
  const against = {
    spaceClasses: sketchSpaceClassesOf(source.style.platform),
    spaceVariables: source.style.variables,
    linkTargets
  };

  const flat: Record<string, Element> = {};
  const platform: Style['platform'] = { desktop: {}, tablet: {}, mobile: {} };
  const used = new Set<string>();
  /** The element each layer or object of each page became, by page and node. */
  const elementOf = new Map<string, string>();
  let imagesToSet = 0;
  pages.forEach((page, index) => {
    const { pageId, slug } = made[index];
    const conversion = sketchPageToSnippet(page, {
      ...against,
      name: page.title,
      parts: ['structure', 'style', 'content', 'components', 'images', 'links']
    });
    const { snippet } = authorSnippet(conversion.snippet, { ...options, declaredClasses });
    imagesToSet += conversion.imagesToSet.length;

    // Two takes of one page of the space share its elements' names: a page's own are kept apart from the others'.
    const rename = new Map<string, string>();
    for (const id of Object.keys(snippet.schema.flat)) {
      const free = uniqueElementId(id, candidate => ids.has(candidate));
      ids.add(free);
      rename.set(id, free);
    }

    const named = (id: string): string => rename.get(id) ?? id;
    for (const [nodeId, elementId] of Object.entries(conversion.elements)) {
      elementOf.set(`${page.id}:${nodeId}`, named(elementId));
    }

    for (const element of Object.values(snippet.schema.flat)) {
      const id = named(element.id);
      const top = element.id === snippet.definition.baseElementId;
      flat[id] = {
        ...element,
        id,
        definition: {
          ...element.definition,
          rootId: pageId,
          parentId: top ? pageId : named(element.definition.parentId ?? pageId),
          ...(element.definition.items ? { items: element.definition.items.map(named) } : {})
        }
      };
      if (element.definition.type === 'reference' && typeof element.attributes.referenceId === 'string') {
        used.add(element.attributes.referenceId);
      }
    }

    flat[pageId] = pageElement(
      pageId,
      page.title.slice(0, 20),
      slug,
      [named(snippet.definition.baseElementId)],
      index === 0
    );
    for (const mode of ['desktop', 'tablet', 'mobile'] as const) {
      Object.assign(platform[mode], snippet.style.platform[mode]);
    }
  });

  const color = { ...source.style.variables.color };
  if (takeTries) {
    for (const page of [...pages].reverse()) {
      for (const [name, value] of Object.entries(page.tries)) {
        if (value !== undefined) {
          color[name] = colorVariable(value);
        }
      }
    }
  }

  const {
    withheldPage: _theSourceOwn,
    redirects: _itsAddresses,
    debugMode: _itsAnswer,
    ...settings
  } = source.schema.settings;
  const style: Style = {
    ...source.style,
    platform: {
      desktop: { ...source.style.platform.desktop, ...platform.desktop },
      tablet: { ...source.style.platform.tablet, ...platform.tablet },
      mobile: { ...source.style.platform.mobile, ...platform.mobile }
    },
    variables: { ...source.style.variables, color }
  };

  const schema: Schema = {
    ...source.schema,
    settings,
    tests: undefined,
    flat,
    pages: made.map(each => each.pageId),
    pageFolders: [],
    components: Object.fromEntries(Object.entries(source.schema.components).filter(([id]) => used.has(id)))
  };

  // Each block chosen: a component of its first occurrence, an instance of it in the place of every other.
  for (const block of components) {
    const [first, ...others] = block.occurrences.flatMap(
      ({ pageId, nodeId }) => elementOf.get(`${pageId}:${nodeId}`) ?? []
    );
    if (!first) {
      continue;
    }

    const names = documentIds(schema);
    const id = uniqueElementId(
      slugifyElementId(slugOf(block.label)) || 'block',
      candidate => names.has(candidate) || Object.hasOwn(schema.components, candidate)
    );
    const instance = (): string => {
      const taken = documentIds(schema);

      return uniqueElementId(`${id}-instance`, candidate => taken.has(candidate));
    };

    if (
      addComponent(
        schema,
        { id, label: block.label, rootId: '', flat: {} },
        { elementId: first, instanceId: instance() }
      )
    ) {
      for (const elementId of others) {
        replaceWithInstance(schema, id, elementId, instance());
      }
    }
  }

  return {
    schema,
    style: { ...style, cache: generateCache(style) },
    made,
    imagesToSet
  };
};
