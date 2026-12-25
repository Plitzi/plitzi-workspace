import { BUILTIN_ELEMENT_CALLBACKS } from '@plitzi/sdk-shared/authoring';

import {
  elementAncestorTypes,
  elementAttributeNames,
  elementAttributeValues,
  elementCallbacks,
  elementDefaultAttributes,
  elementLeafTypes,
  elementPartTypes,
  elementSlots,
  elementSourceTypes,
  elementTriggerReads,
  elementTriggers,
  elementTypeLabels,
  withPluginCatalogs
} from './elements';
import { BUILTIN_GLOBAL_CALLBACKS, BUILTIN_UTILITIES } from './interactions';
import { withNotFoundPage } from './notFoundPage';
import {
  authorSpace as authorSpaceUnchecked,
  authorSnippet as authorSnippetUnchecked,
  FIXABLE_CODES,
  fixSpace as fixSpaceUnchecked,
  lintSpace as lintSpaceUnchecked,
  locateClasses as locateClassesUnchecked,
  locateElements as locateElementsUnchecked,
  planFixes as planFixesUnchecked,
  PUBLISH_HOLDING_CODES,
  suggestSpace as suggestSpaceUnchecked,
  toSpaceIssue,
  toSpaceSuggestion,
  validateSpace as validateSpaceUnchecked,
  validateSnippet as validateSnippetUnchecked
} from './schema';
import { BUILTIN_TRANSFORMERS } from './transformers';

import type {
  AuthorSpaceOptions,
  AuthoredSpace,
  AuthoredSnippet,
  FixResult,
  LintCatalogs,
  LintResult,
  SpaceDocuments,
  SpaceValidationOptions,
  SpaceSpec,
  StepVocabulary,
  Snippet,
  SnippetSpec,
  SpaceIssues,
  Suggestion,
  FixPlan,
  WrittenClass,
  WrittenElement
} from './schema';
import type { SchemaValidationError, SchemaValidationResult } from '@plitzi/sdk-schema';

/**
 * Authoring a space, or a snippet, in code — and the only place any of it lives.
 *
 * Every part of the surface is here: the CSS vocabulary, the element factories, the interaction catalogs and step
 * builders, the binding transformers, and the assembly and validation that turn specs into documents. It used to
 * be a fragment inside each package that owned the thing it described, composed at the end; that made five places
 * to look for one answer, and the composition was the only file that knew they belonged together.
 *
 * What stayed behind is what a RUNTIME reads: an element's declaration primitive, the adapter that draws a declared
 * param as a control, the callbacks a source registers. Those live in `@plitzi/sdk-shared/authoring` — one folder,
 * so nobody has to hunt for them — and this package reads them like anyone else and re-exports them. The arrow
 * points one way, always, and that is what lets this be a package rather than a folder.
 *
 * It is deliberately free of React and of anything that touches a browser: a seed, a migration, a self-hosted
 * server, a build script and a hosted snippet are the places a document gets authored, and none of them can load
 * a component. That is enforced by what it holds — data and functions over data, nothing else — and by a build
 * that bundles its four workspace dependencies in and declares none at all.
 */

/**
 * The documents' own types, as this package's API names them — `SpaceSpec['fonts']` is `SpaceFont[]`, an authored space
 * is a `Schema` and a `Style`. Re-exported so a project imports what it is handed from where it was handed it, rather
 * than learning that they live in `@plitzi/sdk-shared` (or writing `NonNullable<SpaceSpec['fonts']>` to name one).
 */
export type {
  ActionAccess,
  ActionDocument,
  ActionEntry,
  ActionField,
  ActionFieldType,
  ActionLimits,
  BindingCategory,
  BindingTransformer,
  CALL_TYPES,
  CallInputOf,
  CallOutputOf,
  ChannelDeclaration,
  ChannelDeclarations,
  ColorScheme,
  ComponentProp,
  DisplayMode,
  Element,
  ElementBinding,
  ElementDefinition,
  ElementFlagGate,
  ElementInteraction,
  ElementLoadStrategy,
  ElementRuntime,
  FontBase,
  FontDisplay,
  FontFace,
  FontStyle,
  GoogleFont,
  HostedFont,
  InteractionCallback,
  InteractionCallbackContext,
  InteractionCallbackParam,
  InteractionCallbackParamValues,
  InteractionCallbackPreview,
  InteractionCallbackPreviews,
  InteractionCallbackType,
  InteractionParamType,
  InteractionPostCallback,
  ManifestAsset,
  PageFolder,
  PluginBuilder,
  PluginManifest,
  PluginSchema,
  RemoteFont,
  Schema,
  SchemaFlag,
  SchemaFlagRule,
  SchemaRsc,
  SchemaVariable,
  SpaceComponent,
  SpaceCredentialProvider,
  SpaceFont,
  Style,
  StyleAncestor,
  StyleAncestors,
  StyleAttributes,
  StyleBlock,
  StyleCategory,
  StyleItem,
  StyleMode,
  StyleObject,
  StyleState,
  StyleStates,
  StyleThemeValue,
  StyleValue,
  StyleVariableCategory,
  StyleVariableGroup,
  StyleVariableValue,
  StyleVariables,
  StyleVariants,
  SystemFont,
  TagType,
  Theme,
  TypedActionEntry,
  WhileRunning
} from '@plitzi/sdk-shared';
export type { SchemaValidationError, SchemaValidationOptions, SchemaValidationResult } from '@plitzi/sdk-schema';

export * from './decompile';
export * from './explain';
export * from './elements';
export * from './interactions';
export * from './schema';
export * from './sketch';
export * from './import';
export * from './spaceMap';
export * from './spaces';
export * from './style';
export * from './testing';
export { compactSvg } from './svg/compactSvg';
export * from './transformers';

/**
 * The one part of the surface that cannot live here: the vocabulary a RUNTIME reads.
 *
 * An element declares itself with `elementDeclaration` while a page renders, and a source turns its declarations
 * into the builder's controls with `toInteractionCallback` — so both live in `@plitzi/sdk-shared/authoring`, the
 * package everything already depends on, gathered in one folder of their own. Re-exported whole so authoring is
 * still ONE import: an author writing an element's attributes wants `AuthorableAttributes` beside the factory that
 * takes them, and should never learn that this boundary exists.
 */
export * from '@plitzi/sdk-shared/authoring';
// The motion presets, so what the `.d.ts` names is what the package has: `motion: { enter: MOTION_ENTERS[1] }`.
export { MOTION_ENTERS, MOTION_LOOPS, MOTION_TRIGGERS } from '@plitzi/sdk-shared/schema';
// A page's `documentScroll` values, for what writes a page outside a declaration (the MCP's `upsertPage`).
export { DOCUMENT_SCROLLS, isDocumentScroll } from '@plitzi/sdk-elements/elements/declarations';
export type { DocumentScroll } from '@plitzi/sdk-elements/elements/declarations';

/**
 * What a step may name in a document authored here.
 *
 * The catalogs are declared beside the code that implements each action, and the assembly half cannot read them on
 * its own: `@plitzi/sdk-interactions` depends on `@plitzi/sdk-schema`, so the import would close a cycle. This
 * package is the one place that holds both, which is why the check is composed here rather than there.
 */
const STEP_VOCABULARY: StepVocabulary = {
  globalCallbacks: BUILTIN_GLOBAL_CALLBACKS,
  utilities: BUILTIN_UTILITIES,
  triggers: elementTriggers,
  triggerReads: elementTriggerReads,
  callbacks: elementCallbacks,
  sharedCallbacks: BUILTIN_ELEMENT_CALLBACKS
};

/** Everything the composed surface knows about the built-in elements that the assembly half cannot import. */
const ELEMENT_CATALOGS: AuthorSpaceOptions = {
  vocabulary: STEP_VOCABULARY,
  sourceTypes: elementSourceTypes,
  ancestorTypes: elementAncestorTypes,
  partTypes: elementPartTypes,
  slotNames: elementSlots,
  attributeNames: elementAttributeNames,
  typeLabels: elementTypeLabels,
  leafTypes: elementLeafTypes,
  defaultAttributes: elementDefaultAttributes,
  attributeValues: elementAttributeValues,
  transformers: BUILTIN_TRANSFORMERS
};

/**
 * `authorSpace`, holding this SDK's own vocabularies — and each plugin handed in as `plugins`, held to its declaration.
 *
 * Deliberately shadows the one re-exported above — an explicit export wins over a star — so that everybody who
 * imports from this package gets both checks that need to know what this SDK ships.
 *
 * **Flows.** A step naming a callback on the wrong module is refused, and so is a flow starting on a trigger its
 * built-in element never fires, or an element callback aimed at a built-in element that does not answer to it; one
 * naming an action no built-in source declares comes back in `warnings`, since a plugin is free to register a
 * module this process cannot see.
 *
 * **Bindings.** A source may name the element alone and the prefix it publishes under is filled in — which
 * is the half an author cannot see, and is not always the element's own type.
 */
export const authorSpace = (spec: SpaceSpec, options: AuthorSpaceOptions = {}): AuthoredSpace => {
  // A space with no page of its own for an unknown address is given a plain one, and told so.
  const notFound = withNotFoundPage(spec);
  const authored = authorSpaceUnchecked(notFound.spec, withPluginCatalogs({ ...ELEMENT_CATALOGS, ...options }));

  return notFound.added ? { ...authored, suggestions: [...authored.suggestions, notFound.added] } : authored;
};

/**
 * `validateSpace`, holding this SDK's own catalogs — the same gate `authorSpace` puts its output through, for documents
 * written anywhere else: the builder saving through the API, an import, an agent's edit, a JSON edited by hand.
 */
export const validateSpace = (space: SpaceDocuments, options: SpaceValidationOptions = {}): SchemaValidationResult =>
  validateSpaceUnchecked(space, withPluginCatalogs({ ...ELEMENT_CATALOGS, ...options }));

/**
 * `lintSpace`, holding this SDK's own catalogs: what a space's documents MEAN, read the way the runtime will read
 * them — every template, flow, binding, attribute and link. For a caller that already knows the structure holds and
 * wants the problems to show — a panel of them, beside the element each one names.
 */
export const lintSpace = (space: SpaceDocuments, options: LintCatalogs = {}): LintResult =>
  lintSpaceUnchecked(space, withPluginCatalogs({ ...ELEMENT_CATALOGS, ...options }));

/**
 * `fixSpace`, holding the same catalogs `lintSpace` reads with — so a fix settles exactly what the linter reports, on
 * a copy of the documents. `codes` narrows it to some of `FIXABLE_CODES`.
 */
export const fixSpace = (
  space: SpaceDocuments,
  options: LintCatalogs = {},
  codes?: Iterable<string>,
  elements?: Iterable<string>
): FixResult => fixSpaceUnchecked(space, withPluginCatalogs({ ...ELEMENT_CATALOGS, ...options }), codes, elements);

/**
 * `planFixes`, holding the same catalogs: every fix `fixSpace` would make in this declaration, each with the place in
 * the author's code that wrote the element and the edit that makes the fix there — what `plitzi space fix` shows and writes.
 */
export const planFixes = (spec: SpaceSpec, options: AuthorSpaceOptions = {}): FixPlan =>
  planFixesUnchecked(spec, withPluginCatalogs({ ...ELEMENT_CATALOGS, ...options }));

/**
 * `locateElements`, holding the same catalogs: every element the space authors to, with the call in the author's code
 * that wrote it — what `plitzi element where` answers and `plitzi element edit` edits at.
 */
export const locateElements = (spec: SpaceSpec, options: AuthorSpaceOptions = {}): WrittenElement[] =>
  locateElementsUnchecked(spec, withPluginCatalogs({ ...ELEMENT_CATALOGS, ...options }));

/** `locateClasses`, holding the same catalogs: every class the space declares, with the `styles()` call that wrote it. */
export const locateClasses = (spec: SpaceSpec, options: AuthorSpaceOptions = {}): WrittenClass[] =>
  locateClassesUnchecked(spec, withPluginCatalogs({ ...ELEMENT_CATALOGS, ...options }));

/**
 * `authorSnippet`, holding the same vocabularies — the artefact you publish when you are not building a space.
 *
 * A snippet is a subtree hosted as a JSON and dragged onto someone else's canvas, so the checks that matter are
 * the ones about what does NOT travel with it: a class it names but does not carry, a binding onto a provider that
 * stayed behind. Those are the assembly half's; what this adds is the catalog that tells a real source from a typo.
 */
export const authorSnippet = (spec: SnippetSpec, options: AuthorSpaceOptions = {}): AuthoredSnippet =>
  authorSnippetUnchecked(spec, { ...ELEMENT_CATALOGS, ...options });

/**
 * `suggestSpace`, knowing this SDK's own elements: the variants of a Variants element side by side are versions of
 * one place, never offered as a list — what `authorSpace` says of them too.
 */
export const suggestSpace = (
  documents: Parameters<typeof suggestSpaceUnchecked>[0],
  options: Parameters<typeof suggestSpaceUnchecked>[1] = {}
): Suggestion[] => suggestSpaceUnchecked(documents, { ancestorTypes: elementAncestorTypes, ...options });

const NO_CUSTOM_CSS = { customCss: '' };

const fixKey = ({ code, elementId }: { code: string; elementId: string | null }): string =>
  `${code} ${elementId ?? ''}`;

/**
 * What is wrong with a space's two documents, read as every surface lists it — the builder's Space check, the publish
 * gate, an agent over the MCP: its errors and warnings (`validateSpace`), and the shorter ways to the same page
 * (`suggestSpace`). Structure first: suggestions are read only off a document with no error, since on a broken one the
 * copies they compare are not what will be served. `pluginTypes` are the plugins' element types, read as types and not
 * as typos; `stylesheets` the CSS they publish, so a token only a plugin reads is not said unused;
 * `connectorFields` which fields of its records each connector sends (`connectorFieldsOf`), and `serverData` what its data
 * files answer (`dataFilesReader`).
 */
export const spaceIssues = (
  written: SpaceDocuments,
  {
    pluginTypes,
    stylesheets,
    connectorFields,
    serverData
  }: { pluginTypes?: string[]; stylesheets?: string[] } & Pick<LintCatalogs, 'connectorFields' | 'serverData'> = {}
): SpaceIssues => {
  // A document kept with no CSS of its own at all is one with none: it is read, not a check that breaks.
  const space: SpaceDocuments = {
    ...written,
    schema: { ...written.schema, settings: { ...NO_CUSTOM_CSS, ...written.schema.settings } }
  };
  const { errors, warnings } = validateSpace(space, {
    ...(pluginTypes ? { pluginTypes } : {}),
    connectorFields,
    serverData
  });
  const suggestions =
    errors.length > 0
      ? []
      : suggestSpace(space, { ...(pluginTypes ? { pluginTypes } : {}), ...(stylesheets ? { stylesheets } : {}) });

  // What holds the space from publishing is listed with its errors — what the publish gate reads — though written.
  const holding = warnings.filter(warning => PUBLISH_HOLDING_CODES.has(warning.code));

  // A code that has a fix may be raised by a case the fix leaves to a person. Offered on the code alone, "Fix 1
  // automatically" answered that there was nothing to fix: it is offered where fixing changes something.
  const canFix = [...errors, ...warnings].some(problem => FIXABLE_CODES.has(problem.code));
  const settled = new Set(
    canFix ? fixSpace(space, { ...(pluginTypes ? { pluginTypes } : {}), connectorFields }).applied.map(fixKey) : []
  );
  const listed = (problem: SchemaValidationError) => {
    const issue = toSpaceIssue(problem);

    return { ...issue, fixable: issue.fixable && settled.has(fixKey(issue)) };
  };

  return {
    errors: [...errors, ...holding].map(listed),
    warnings: warnings.filter(warning => !PUBLISH_HOLDING_CODES.has(warning.code)).map(listed),
    suggestions: suggestions.map(toSpaceSuggestion)
  };
};

/** `validateSnippet`, holding this SDK's own catalogs — for a manifest authored elsewhere. */
export const validateSnippet = (snippet: Snippet, options: SpaceValidationOptions = {}): SchemaValidationResult =>
  validateSnippetUnchecked(snippet, { ...ELEMENT_CATALOGS, ...options });
