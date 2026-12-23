import { isRecord } from '@plitzi/sdk-shared/helpers';
import { EMPTY_SCHEMA } from '@plitzi/sdk-shared/schema';

import { GLOBAL_SOURCES } from './bindings';
import { slugify } from './ids';
import { SPACE_IDENTITY_WARNINGS } from './lint/identity';
import { authorSpace } from './space';
import { validateSpace } from './validate';

import type { AuthorSpaceOptions, AuthoredSnippet, SnippetSpec } from './types';
import type { SpaceValidationOptions } from './validate';
import type { SchemaValidationError, SchemaValidationResult } from '@plitzi/sdk-schema';
import type { Element, Schema, Style, Snippet } from '@plitzi/sdk-shared';

/**
 * Authoring a snippet — the artefact someone publishes when they are not building a space.
 *
 * A snippet is a subtree, the style rules that dress it and a name, hosted as a JSON someone drags onto a canvas
 * that this file has never seen. That last part is the whole difficulty: a space is validated against itself, and
 * a snippet is validated against a space it will only meet later. Everything below exists to catch what only
 * shows up over there — a class the snippet names but does not carry, a binding onto a provider that stayed
 * behind.
 *
 * The subtree is authored as a one-page space and the page is then taken off. Not a shortcut: it is what keeps a
 * snippet held to exactly the rules a space is held to — the same id derivation, the same class declarations, the
 * same flow vocabulary, the same insertion through `FlatMap` — instead of a second, laxer writer of documents.
 *
 * `FlatMap.flatAsSnippet` is the same artefact from the other direction — the builder cutting a subtree out of a
 * live space — and stays where it is. It answers a question that does not arise here (which of a space's rules and
 * variables belong to this subtree; here it is everything the declaration carries), and it clones through
 * `cloneElements`, which mints fresh ids: authoring the same snippet twice has to write the same file.
 */

/** The artefact this module produces, re-exported so authoring a snippet needs one import. */
export type { Snippet } from '@plitzi/sdk-shared';

const dedupe = (errors: SchemaValidationError[]): SchemaValidationError[] => {
  const seen = new Set<string>();

  return errors.filter(error => {
    const key = `${error.code}:${error.elementId ?? ''}:${error.message}`;
    if (seen.has(key)) {
      return false;
    }

    seen.add(key);

    return true;
  });
};

/**
 * The base element and everything under it, re-rooted on the base.
 *
 * A snippet carries no page, so the root of the subtree becomes its own `rootId` and answers to no parent — which
 * is the shape `cloneElements` expects when the snippet is dropped into someone else's space.
 */
const fragmentOf = (flat: Schema['flat'], baseElementId: string): Schema['flat'] => {
  const fragment: Schema['flat'] = {};

  const walk = (id: string): void => {
    const element = flat[id] as Element | undefined;
    if (!element) {
      return;
    }

    const isBase = id === baseElementId;
    const { parentId, ...definition } = element.definition;

    fragment[id] = {
      ...element,
      definition: {
        ...definition,
        rootId: baseElementId,
        ...(isBase ? {} : { parentId })
      }
    };

    element.definition.items?.forEach(walk);
  };

  walk(baseElementId);

  return fragment;
};

const styleHolds = (style: Style, selector: string): boolean =>
  Object.values(style.platform).some(items => selector in items);

/**
 * A selector minted for one element, as opposed to a class the author named.
 *
 * The distinction cannot be read off a document — both are plain names in `styleSelectors` — but it decides
 * whether a name missing from the style is a problem: a minted selector carries the element's own rules and is
 * simply not written when there are none, while a NAMED class that is missing is a rule the snippet expected to
 * bring along and did not. Judged by shape, and the cost of judging wrong is a warning nobody gets rather than one
 * that misleads.
 */
const looksMinted = (selector: string, type: string): boolean => new RegExp(`^${type}-[0-9a-f]+$`).test(selector);

/**
 * Classes the snippet names but does not carry.
 *
 * The failure it removes is invisible to whoever publishes the snippet and lands on whoever installs it: the
 * element keeps the class, the class resolves to nothing in the space it was dropped into, and it renders
 * unstyled — a document every layer considers perfectly valid.
 *
 * A warning rather than an error, because a name absent from the style has two readings and only the author can
 * tell them apart; deduped by name, so a class named by forty elements is heard once.
 */
const validateSelectors = (schema: Snippet['schema'], style: Style): SchemaValidationError[] => {
  const missing = new Map<string, string>();

  Object.values(schema.flat).forEach(element => {
    Object.values(element.definition.styleSelectors).forEach(value => {
      value
        .split(/\s+/)
        .filter(Boolean)
        .forEach(selector => {
          // The element-type selector every element of a type carries: it belongs to the SDK, not to the snippet.
          if (selector.startsWith('plitzi__') || looksMinted(selector, element.definition.type)) {
            return;
          }

          if (!styleHolds(style, selector)) {
            missing.set(selector, element.id);
          }
        });
    });
  });

  return [...missing].map(([selector, elementId]) => ({
    code: 'SNIPPET_SELECTOR_NOT_CARRIED',
    message: `This snippet names the class "${selector}", which its own style does not declare. Dropped into another space it renders unstyled unless that space happens to declare the same name.`,
    elementId,
    details: { selector }
  }));
};

/**
 * A binding onto something the snippet leaves behind.
 *
 * A source names an element by id, and a snippet is a fragment: bind to a provider that stayed in the space
 * the snippet was cut from and the binding is dead the moment it is published — the element renders its
 * placeholder, and nothing anywhere reports a missing name. It is the failure a snippet author cannot see, and
 * the one that survives every other check, since the document is internally consistent about a name that is
 * simply not there.
 */
const validateBindingScope = (schema: Snippet['schema']): SchemaValidationError[] => {
  const errors: SchemaValidationError[] = [];
  const refs = new Set(Object.keys(schema.flat));

  Object.values(schema.flat).forEach(element => {
    Object.entries(element.definition.bindings ?? {}).forEach(([category, bindings]) => {
      bindings.forEach(binding => {
        const head = binding.source.split('.')[0];
        const separator = head.indexOf('_');
        if (separator === -1) {
          // The globals are registered by the space, so they travel with any of them.
          return;
        }

        const ref = head.slice(separator + 1);
        if (refs.has(ref)) {
          return;
        }

        errors.push({
          code: 'SNIPPET_BINDING_OUT_OF_SCOPE',
          message: `Element "${element.id}" binds ${category}.${binding.to} to "${binding.source}", but "${ref}" is not part of this snippet. The element publishing it stays behind, so the binding resolves to nothing wherever the snippet is dropped — bring the provider into the snippet, or bind to one of the globals (${GLOBAL_SOURCES.join(', ')}).`,
          elementId: element.id,
          details: { source: binding.source, elementId: ref }
        });
      });
    });
  });

  return errors;
};

/** The binding an error is about: the element carrying it and the source it names. */
const bindingKey = ({ elementId, details }: SchemaValidationError): string => {
  const source =
    typeof details === 'object' && details !== null && 'source' in details && typeof details.source === 'string'
      ? details.source
      : '';

  return `${elementId ?? ''}:${source}`;
};

/**
 * Whether a snippet is one a builder can instantiate.
 *
 * Everything `validateSpace` asks of a pair of documents, read as a fragment rather than as a space — orphans are
 * counted from the base element, since there are no pages to count them from — plus the four things only a
 * snippet can get wrong.
 */
export const validateSnippet = (snippet: Snippet, options: SpaceValidationOptions = {}): SchemaValidationResult => {
  const { definition, schema, style } = snippet;
  const { baseElementId } = definition;
  const errors: SchemaValidationError[] = [];

  const base = schema.flat[baseElementId] as Element | undefined;
  if (!base) {
    errors.push({
      code: 'SNIPPET_MISSING_BASE',
      message: `This snippet names "${baseElementId}" as its base element, which is not in its schema. That is the element a builder instantiates, so nothing would be dropped.`,
      details: { baseElementId }
    });
  } else if (base.definition.parentId) {
    errors.push({
      code: 'SNIPPET_BASE_NOT_ROOT',
      message: `The base element "${baseElementId}" has parentId "${base.definition.parentId}". A snippet's base element is the root of what travels and answers to no parent.`,
      elementId: baseElementId
    });
  }

  const pages = Object.values(schema.flat).filter(element => element.definition.type === 'page');
  pages.forEach(page =>
    errors.push({
      code: 'SNIPPET_CONTAINS_PAGE',
      message: `Element "${page.id}" is a page. A snippet is a subtree dropped onto a canvas — a page inside one has nowhere to go.`,
      elementId: page.id
    })
  );

  // Read as a space with no pages: the fragment is all the space there is, and nothing else of one travels with it.
  const { errors: spaceErrors, warnings } = validateSpace(
    { schema: { ...EMPTY_SCHEMA.schema, ...schema }, style },
    { ...options, baseElementId }
  );
  // A binding onto a provider left behind is also a name the structural pass cannot resolve; the snippet's own
  // reading says what to do about it, so it is the one that is kept.
  const outOfScope = validateBindingScope(schema);
  const told = new Set(outOfScope.map(bindingKey));
  const structural = spaceErrors.filter(
    error => error.code !== 'UNRESOLVED_BINDING_SOURCE' || !told.has(bindingKey(error))
  );
  const all = dedupe([...structural, ...errors, ...outOfScope]);

  return { valid: all.length === 0, errors: all, warnings: dedupe([...warnings, ...validateSelectors(schema, style)]) };
};

/** The throwing flavour. Returns what was survivable so a caller can decide what to do about it. */
export const assertSnippetValid = (
  snippet: Snippet,
  context: string,
  options: SpaceValidationOptions = {}
): SchemaValidationError[] => {
  const { valid, errors, warnings } = validateSnippet(snippet, options);
  if (!valid) {
    throw new Error(
      `Invalid snippet (${context}):\n${errors.map(error => `  - [${error.code}] ${error.message}`).join('\n')}`
    );
  }

  return warnings;
};

/**
 * Build a snippet's manifest from a declaration. Throws if the result would not be one a builder can instantiate.
 *
 * The manifest is handed back on its own so it can be written out as it stands — `JSON.stringify(snippet)` is the
 * file a builder fetches — with the warnings beside it rather than inside it.
 */
export const authorSnippet = (spec: SnippetSpec, options: AuthorSpaceOptions = {}): AuthoredSnippet => {
  const { name, description, root } = spec;
  const { schema, style, warnings } = authorSpace(
    {
      name,
      permanentUrl: spec.key ?? slugify(name, 'snippet'),
      classes: spec.classes,
      elements: spec.elements,
      variables: spec.variables,
      schemaVariables: spec.schemaVariables,
      mode: spec.mode,
      theme: spec.theme,
      pages: [{ name, slug: '', body: [root] }]
    },
    // Its one page is scaffolding: a page id it names is one of the space it goes into, held only against those named.
    { ...options, declaredPages: options.declaredPages ?? [] }
  );

  const page = schema.flat[schema.pages[0]];
  const [baseElementId] = page.definition.items ?? [];

  const snippet: Snippet = {
    definition: { name, description, baseElementId },
    schema: { flat: fragmentOf(schema.flat, baseElementId), variables: schema.variables },
    style
  };

  if (options.readInPlace) {
    return { snippet, warnings };
  }

  // The space it was authored as and the fragment that ships are two readings of the same document, so a structural
  // warning is raised by both; the step warnings only the space pass can produce.
  // A class the space it goes into declares is carried by that space, never by the snippet.
  const snippetWarnings = assertSnippetValid(snippet, `authored snippet "${name}"`, {
    sourceTypes: options.sourceTypes
  }).filter(
    warning =>
      warning.code !== 'SNIPPET_SELECTOR_NOT_CARRIED' ||
      !options.declaredClasses?.some(name => isRecord(warning.details) && warning.details.selector === name)
  );

  // The space it was authored in is scaffolding: its name, icon and share picture are nobody's, and never said. What
  // the fragment's reading says of an element is said once, as it says it: the space's pass names the scaffolding's
  // page ("on page …"), which the snippet does not have.
  const saidOfFragment = new Set(snippetWarnings.map(warning => `${warning.code}:${warning.elementId ?? ''}`));
  const own = warnings.filter(
    warning =>
      !SPACE_IDENTITY_WARNINGS.includes(warning.code) &&
      (warning.elementId === undefined || !saidOfFragment.has(`${warning.code}:${warning.elementId}`))
  );

  return { snippet, warnings: dedupe([...own, ...snippetWarnings]) };
};
