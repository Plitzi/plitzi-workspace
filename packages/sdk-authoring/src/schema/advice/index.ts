import { suggestContent } from './content';
import { suggestCustomCss } from './customCss';
import { suggestCustomCssSlots } from './customCssSlots';
import { suggestDeclarations } from './declarations';
import { declaredClasses } from './declaredClasses';
import { suggestElementColours } from './elementColors';
import { suggestFailureUnsaid } from './failureUnsaid';
import { suggestFolderIndex } from './folderIndex';
import { suggestHeadingOrder } from './headingOrder';
import { suggestHeavyLayouts, suggestHeavyPages, suggestManyElements } from './heavyPages';
import { suggestShareImage } from './identity';
import { suggestImages } from './images';
import { suggestMain } from './landmarks';
import { suggestMotion } from './motion';
import { suggestMovedLinks } from './movedLinks';
import { suggestPluginHosts, suggestUnusedPlugins } from './pluginHosts';
import { suggestRepeatedExpressions } from './repeatedExpressions';
import { signaturesOf, suggestRepeats } from './repeats';
import { suggestResponsive } from './responsive';
import { suggestStandalonePages } from './standalonePages';

import type { Suggestion } from './types';
import type { Schema, Style } from '@plitzi/sdk-shared';

export { suggestClassOverrides } from './classOverrides';
export { unusedDeclarations } from './declarations';
export type { WornClass, WornList } from './classOverrides';
export type { Suggestion } from './types';

/** Every element of the pages' tree and of each component's. */
const elementsOf = (schema: Schema) =>
  [schema.flat, ...Object.values(schema.components).map(component => component.flat)].flatMap(flat =>
    Object.values(flat)
  );

/**
 * What each element quiets (`definition.quiet`): a suggestion about an element written that way on purpose is left
 * out — here, so authoring, the builder's list and the MCP leave out the same ones. The pages' tree and every
 * component's.
 */
const quietCodes = (schema: Schema): Map<string, string[]> =>
  new Map(
    elementsOf(schema).flatMap(element =>
      element.definition.quiet ? [[element.id, element.definition.quiet] as const] : []
    )
  );

/**
 * A shorter way to the same page: what a space's documents could say with fewer elements or less CSS — or, for its
 * animations, a lighter one, and for its headings, an outline a screen reader reads whole.
 *
 * Not the linter. `lintSpace` reports what renders something other than what was written, and a space is refused or
 * warned for it; nothing here is wrong — the page renders exactly as written. These are the platform's own ways to say
 * it once instead of many times (layouts, components, lists, an element's own `content`, a class's states, the SDK's
 * defaults), to move it cheaply (the compositor's properties), and what it declares and never uses or says twice —
 * offered to whoever wrote it the long way: an agent that did not know them, or a person who has not met them yet.
 * Each names what to write instead, and the ones about elements say how many it saves, which is what they are ranked
 * by.
 */
/**
 * What to do with the suggestions, said beside them wherever an agent reads them — the MCP's apply, `npm run author`:
 * none is what the person asked for, and which to take is the agent's call. One that only tidies what it just wrote is
 * taken on the way; one that reshapes the person's space — ten pages made one page and a data file, blocks made a
 * component — is a change they never saw coming, and is asked first. A run with nobody to ask takes them.
 */
export const SUGGESTIONS_NOTE =
  "Not part of what was asked — your call: take one that only tidies what you just wrote and carry on; one that reshapes the person's space (pages into one page with data, blocks into a component or a layout, anything removed), say what it would change and save and ask before making it, once what they asked is done.";

export const suggestSpace = (
  { schema, style }: { schema: Schema; style: Style },
  {
    stylesheets = [],
    families = [],
    pluginTypes = [],
    ancestorTypes = {}
  }: {
    /** The CSS the pages load besides the space's own — its plugins' stylesheets: a token read there is read. */
    stylesheets?: readonly string[];
    /** The pages each `pageFamily` wrote, by id: what they share is written once, never a copy. */
    families?: readonly (readonly string[])[];
    /**
     * The plugin types authoring was handed, as `withPluginCatalogs` lists them: `custom:<type>` for each plugin whose
     * declaration it has — a `custom` element naming one placed it by name.
     */
    pluginTypes?: readonly string[];
    /** The types that only work inside another, and that type (`elementAncestorTypes`): a Variants element's variants. */
    ancestorTypes?: Readonly<Record<string, string>>;
  } = {}
): Suggestion[] => {
  // Read once for both that ask what is written again: it is a reading of every element.
  const signatures = signaturesOf(schema.flat, declaredClasses(style));

  return withoutQuieted(schema, [
    ...suggestRepeats(schema, signatures, families, ancestorTypes),
    ...suggestContent(schema, style),
    ...suggestCustomCss(schema, style),
    ...suggestCustomCssSlots(schema),
    ...suggestMotion(schema, style),
    ...suggestShareImage(schema),
    ...suggestDeclarations(schema, style, stylesheets),
    ...suggestPluginHosts(schema, pluginTypes),
    ...suggestUnusedPlugins(schema, pluginTypes),
    ...suggestElementColours(style),
    ...suggestHeadingOrder(schema),
    ...suggestMain(schema),
    ...suggestStandalonePages(schema),
    ...suggestFolderIndex(schema),
    ...suggestMovedLinks(schema),
    ...suggestFailureUnsaid(schema),
    ...suggestImages(schema, style),
    ...suggestHeavyPages(schema, signatures),
    ...suggestHeavyLayouts(schema),
    ...suggestManyElements(schema),
    ...suggestResponsive(schema, style),
    ...suggestRepeatedExpressions(schema)
  ]).sort((a, b) => b.saves - a.saves);
};

/**
 * The suggestions no element they are about quiets — for those read beside the documents, too (authoring's own). Nor
 * the one element all of them sit in: copies side by side are said alike on purpose once, on the row that holds them
 * (`quiet` on a plan picker's options, not on each plan's card).
 */
export const withoutQuieted = (schema: Schema, suggestions: Suggestion[]): Suggestion[] => {
  const quiets = quietCodes(schema);
  const parents = new Map(elementsOf(schema).map(element => [element.id, element.definition.parentId]));
  const holder = (ids: readonly string[]): string[] => {
    const held = new Set(ids.map(id => parents.get(id)));
    const [parent] = held;

    return held.size === 1 && parent !== undefined ? [parent] : [];
  };

  return suggestions.filter(
    suggestion =>
      ![...suggestion.elementIds, ...holder(suggestion.elementIds)].some(
        id => quiets.get(id)?.includes(suggestion.code) === true
      )
  );
};
