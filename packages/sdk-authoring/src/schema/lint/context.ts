import { componentNamed, isInstance, parentChain, renderContext } from '@plitzi/sdk-schema';
import { declaredExperiments } from '@plitzi/sdk-shared/experiments';
import { getSlugParams } from '@plitzi/sdk-shared/navigation';

import type { RefusalCode, WarningCode } from '../codes';
import type { AuthorSpaceOptions } from '../types';
import type { SchemaValidationError } from '@plitzi/sdk-schema';
import type { Element, Schema, SpaceComponent, Style } from '@plitzi/sdk-shared';

/**
 * What the linter reads besides the documents: the vocabularies the elements, the interactions and the transformers
 * declare — the same catalogues `authorSpace` takes, documented there. Each is optional, and a check that needs one it
 * was not given is skipped: a document read with no catalogue is held only to what it can prove on its own.
 */
/** The built-in element that hosts a component of the project's own, named by its `renderType`. */
export const CUSTOM_TYPE = 'custom';

const HOSTED = `${CUSTOM_TYPE}:`;

/** The name a component hosted by a `custom` element is declared under: `custom:<renderType>`. */
export const hostedType = (renderType: string): string => `${HOSTED}${renderType}`;

/** The component a `custom:<renderType>` name hosts; undefined for a plugin's own type. */
export const hostedComponentOf = (type: string): string | undefined =>
  type.startsWith(HOSTED) ? type.slice(HOSTED.length) : undefined;

/** The name an element's plugin is declared under: its own type, or `custom:<renderType>` for one a `custom` hosts. */
export const pluginKeyOf = (element: Element): string => {
  const { type } = element.definition;
  const renderType = element.attributes.renderType;

  return type === CUSTOM_TYPE && typeof renderType === 'string' ? hostedType(renderType) : type;
};

export type LintCatalogs = AuthorSpaceOptions;

export type LintIssue = SchemaValidationError;

/** An attribute read as text: a document stores what an editor wrote, which is not always the string a type says. */
export const textOf = (value: unknown, fallback = ''): string => (typeof value === 'string' ? value : fallback);

/** Every string inside a value, however deep — a step's params nest objects and lists of them. */
export const stringsIn = (value: unknown): string[] => {
  if (typeof value === 'string') {
    return [value];
  }

  if (Array.isArray(value)) {
    return value.flatMap(stringsIn);
  }

  return typeof value === 'object' && value !== null ? Object.values(value).flatMap(stringsIn) : [];
};

/**
 * One reading of a space, shared by every rule: who is where, who publishes what, and the words to name them with.
 *
 * Built once per lint for the pages' tree, and once per component for its own: a component is closed, so what its
 * elements can read is what its own tree publishes — and `props` — never the page an instance of it sits on. Rules
 * push into `errors` — what renders something other than what was written — and `warnings` — what renders, and
 * probably not as meant.
 */
export class LintContext {
  readonly errors: LintIssue[] = [];
  readonly warnings: LintIssue[] = [];

  readonly flat: Schema['flat'];
  readonly pageIds: ReadonlySet<string>;
  /** What a page id a step or a link names may be: the document's pages, or those declared (`declaredPages`). */
  readonly pageTargets: ReadonlySet<string>;
  /** Layout shells: roots that are not pages. */
  readonly layoutIds: ReadonlySet<string>;
  /** Every element that publishes a source, by id, and the prefix it publishes it under. */
  readonly sources: ReadonlyMap<string, string>;
  readonly variables: ReadonlySet<string>;
  /** The space's computed values, in the order they are declared. */
  readonly computed: readonly string[];
  /** The feature flags the space declares, by name. */
  readonly flags: readonly string[];
  /** The experiments the space's Variants elements chosen by chance run, by name — on its pages and in its components. */
  readonly experiments: readonly string[];

  constructor(
    readonly schema: Schema,
    readonly style: Style,
    readonly catalogs: LintCatalogs,
    /** The component whose tree this reads; absent for the pages' tree. */
    readonly component?: SpaceComponent
  ) {
    this.flat = component ? component.flat : schema.flat;
    this.pageIds = new Set(component ? [] : schema.pages);
    this.pageTargets = catalogs.declaredPages ? new Set(catalogs.declaredPages) : this.pageIds;
    this.layoutIds = new Set(
      Object.values(this.flat)
        .filter(element => !element.definition.parentId && element.definition.type === 'layoutContainer')
        .map(element => element.id)
        .filter(id => !this.pageIds.has(id))
    );
    const sourceTypes = catalogs.sourceTypes ?? {};
    this.sources = new Map(
      Object.values(this.flat)
        .filter(element => Object.hasOwn(sourceTypes, element.definition.type))
        .map(element => [element.id, sourceTypes[element.definition.type]])
    );
    this.variables = new Set(schema.variables.map(variable => variable.name));
    this.computed = Object.keys(schema.settings.computed ?? {});
    this.flags = Object.keys(schema.flags ?? {});
    this.experiments = Object.keys(declaredExperiments(schema));
  }

  error(code: RefusalCode, message: string, elementId?: string): void {
    this.errors.push({ code, message, ...(elementId === undefined ? {} : { elementId }), ...this.componentField() });
  }

  warn(code: WarningCode, message: string, elementId?: string, details?: Record<string, unknown>): void {
    this.warnings.push({
      code,
      message,
      ...(elementId === undefined ? {} : { elementId }),
      ...(details ? { details } : {}),
      ...this.componentField()
    });
  }

  private componentField(): { componentId?: string } {
    return this.component ? { componentId: this.component.id } : {};
  }

  /** The component an instance places, when the space declares it. */
  instanceOf(element: Element): SpaceComponent | undefined {
    const { referenceId } = element.attributes;

    return isInstance(element) && typeof referenceId === 'string'
      ? componentNamed(this.schema, referenceId)
      : undefined;
  }

  element(id: string): Element | undefined {
    return Object.hasOwn(this.flat, id) ? this.flat[id] : undefined;
  }

  private serverIdsRead: ReadonlySet<string> | undefined;

  /**
   * The ids of the tree's server elements (`runtime: 'server'`), walked once per lint: asked of by each server element
   * linted, a walk each made linting the platform's website — thousands of elements — quadratic, and seconds long.
   */
  get serverIds(): ReadonlySet<string> {
    this.serverIdsRead ??= new Set(
      Object.values(this.flat).flatMap(each => (each.definition.runtime === 'server' ? [each.id] : []))
    );

    return this.serverIdsRead;
  }

  /**
   * The catalog entry an element is held to — its type, except for a `custom` host, which is the component it hosts.
   *
   * A `custom` element is a slot for a component named by `renderType`, and what it fires, answers and reads are that
   * component's. With the component's declaration handed in (`plugins`), it is held to that, under `custom:<renderType>`;
   * without one there is nothing to hold it to, and `undefined` says so — so a plugin's own event is not refused as
   * something a bare `custom` never fires.
   */
  catalogType(element: Element): string | undefined {
    const { type } = element.definition;
    if (type !== CUSTOM_TYPE) {
      return type;
    }

    const renderType = textOf(element.attributes.renderType);
    const hosted = hostedType(renderType);

    return renderType && this.catalogs.pluginTypes?.includes(hosted) ? hosted : undefined;
  }

  /** The attributes a type reads, or null where that is open: a plugin, or a `custom` whose component decides. */
  attributeNames(type: string): readonly string[] | null {
    const { attributeNames } = this.catalogs;

    return attributeNames && Object.hasOwn(attributeNames, type) ? attributeNames[type] : null;
  }

  /**
   * The attributes this element reads: its type's, and what being where it is adds — an instance reads the props its
   * component declares, each an attribute of its own, and a child of an instance names the slot it fills.
   */
  /** What the element's type — its component's, for a `custom` one — writes when an attribute is left out. */
  defaultsFor(element: Element): Record<string, unknown> {
    return this.catalogs.defaultAttributes?.[this.catalogType(element) ?? element.definition.type] ?? {};
  }

  attributeNamesFor(element: Element): readonly string[] | null {
    const names = this.attributeNames(this.catalogType(element) ?? element.definition.type);
    const parentId = element.definition.parentId;
    const parent = parentId ? this.element(parentId) : undefined;
    const extra = [
      ...Object.keys(this.instanceOf(element)?.props ?? {}),
      ...(parent && isInstance(parent) ? ['slot'] : [])
    ];

    return names && extra.length > 0 ? [...names, ...extra] : names;
  }

  /** How a message names an element: its type and id, and the page or layout it is on. */
  describe(id: string): string {
    const element = this.element(id);
    if (!element) {
      return `"${id}"`;
    }

    if (this.pageIds.has(id)) {
      return `Page "${textOf(element.attributes.name, id)}"`;
    }

    if (this.layoutIds.has(id)) {
      return `Layout "${id}"`;
    }

    const rootId = element.definition.rootId;
    const root = this.element(rootId);
    const place = this.component
      ? ` in component "${this.component.id}"`
      : this.pageIds.has(rootId)
        ? ` on page "${textOf(root?.attributes.name, rootId)}"`
        : this.layoutIds.has(rootId)
          ? ` in layout "${rootId}"`
          : '';

    return `Element "${element.definition.type}" (${id})${place}`;
  }

  /** The elements `id` is nested in, as the document stores them — what "inside a form" means. */
  ancestors(id: string): Set<string> {
    return new Set(parentChain(this.flat, id));
  }

  /**
   * The elements whose sources `id` can read: everything it renders inside, the layout shells around its page included
   * — the walk the runtime makes, so a provider beside the slot in a layout is not in it.
   */
  scope(id: string): Set<string> {
    return new Set(renderContext(this.flat, id));
  }

  /** The route params an element's page declares; a layout renders on every page, so it sees all of them. */
  routeParams(id: string): string[] {
    const rootId = this.element(id)?.definition.rootId ?? id;
    const slugOf = (pageId: string): string => textOf(this.element(pageId)?.attributes.slug);
    if (this.pageIds.has(rootId)) {
      return getSlugParams(slugOf(rootId));
    }

    return [...new Set([...this.pageIds].flatMap(pageId => getSlugParams(slugOf(pageId))))];
  }
}
