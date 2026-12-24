import { resolveLayoutChain } from './layoutChain';
import { pageWithheldOf, withheldPageOf } from './pageAccess';
import getSourceName from '../dataSource/helpers/getSourceName';
import { passesFlagGate } from '../flags/resolveFlags';
import { isRecord } from '../helpers/isRecord';
import { processTwigValue } from '../helpers/twigWrapper';

import type { Element, ElementFlagGate, Schema } from '../types';

/**
 * Which elements of a page want data from the server — the one definition of it, because both sides of RSC have to
 * agree on the answer. The rendering server asks before calling its `space.rscData` adapter, and the client asks before
 * spending a request on `/_rsc`: a page whose subtree holds no `runtime: 'server'` element has nobody to give a
 * payload to, so resolving one costs an API call, a connector read or a round trip that nothing will ever read.
 *
 * Page-scoped and not schema-scoped on purpose. A space is normally a mix — one page backed by a CMS, the next one
 * static — and the whole point is that rendering the static one must not pay for the other one's providers.
 *
 * The walk is iterative to stay safe on deeply nested schemas, and follows `definition.items`, so a server element
 * nested under any number of plain containers is still found.
 *
 * **It starts from the page AND every shell around it.** A layout is rendered with the page — its sidebar, its header
 * — so a server element that lives in one is on this page as far as the visitor can tell. Walked from the page alone,
 * a provider in the dashboard's sidebar was never resolved: the payload came back empty, the element rendered with
 * nothing, and no layer reported it.
 *
 * A page withheld from its visitor holds nothing of its own; the page the space draws in its place
 * (`settings.withheldPage`) is walked instead, as its body.
 */
/**
 * Given the flags as they resolved, an element gated off by one is skipped with its whole subtree — it will not be
 * rendered, so nothing in it wants data, and resolving it would put a feature that is off into the payload anyway.
 */
/** A server element of a page, with the flag gates on its way from the page: its own and every ancestor's. */
type Walked = { element: Element; gates: ElementFlagGate[] };

type WalkedPage = { pages: Schema['pages'] | undefined; settings: Schema['settings'] | undefined; found: Walked[] };

/**
 * Each page's walk, kept per `flat` — the schema's objects are replaced, never changed — and per the list of pages and
 * settings it read: the page server asked it three times for every request (the render, the providers' data, the
 * head), and each walked every element of the page and its shells.
 */
const walks = new WeakMap<Schema['flat'], Map<string, WalkedPage>>();

const walkPage = (
  schema: Pick<Schema, 'flat'> & Partial<Pick<Schema, 'pages' | 'settings'>>,
  pageId: string
): Walked[] => {
  const found: Walked[] = [];
  const seen = new Set<string>();
  const page = schema.flat[pageId] as Element | undefined;
  const text = (value: unknown): string => (typeof value === 'string' ? value : '');
  const shells = page
    ? resolveLayoutChain(
        id => schema.flat[id] as Element | undefined,
        text(page.attributes.layout),
        text(page.attributes.layoutContainer)
      ).map(link => link.layout)
    : [];
  const instead = pageWithheldOf(page?.attributes) ? withheldPageOf(schema) : undefined;
  const pending: { id: string; gates: ElementFlagGate[] }[] = [
    pageId,
    ...shells,
    ...(instead === undefined ? [] : [instead])
  ].map(id => ({ id, gates: [] }));
  while (pending.length > 0) {
    const next = pending.pop();
    if (next === undefined || seen.has(next.id)) {
      continue;
    }

    seen.add(next.id);
    const element = schema.flat[next.id] as Element | undefined;
    if (!element) {
      continue;
    }

    const { flag, items, runtime } = element.definition;
    const gates = flag ? [...next.gates, flag] : next.gates;
    if (runtime === 'server') {
      found.push({ element, gates });
    }

    if (items) {
      pending.push(...items.map(id => ({ id, gates })));
    }
  }

  return found;
};

const walkedPage = (
  schema: Pick<Schema, 'flat'> & Partial<Pick<Schema, 'pages' | 'settings'>>,
  pageId: string
): Walked[] => {
  const byPage = walks.get(schema.flat) ?? new Map<string, WalkedPage>();
  walks.set(schema.flat, byPage);
  const known = byPage.get(pageId);
  if (known && known.pages === schema.pages && known.settings === schema.settings) {
    return known.found;
  }

  const found = walkPage(schema, pageId);
  byPage.set(pageId, { pages: schema.pages, settings: schema.settings, found });

  return found;
};

export const collectServerElements = (
  schema: Pick<Schema, 'flat'> & Partial<Pick<Schema, 'pages' | 'settings'>>,
  pageId: string | undefined,
  ids?: string[],
  flags?: Record<string, boolean>
): Element[] => {
  if (pageId === undefined) {
    return [];
  }

  const requested = ids ? new Set(ids) : undefined;

  // An element sits under one parent, so the gates on its one way from the page are every gate it is behind.
  return walkedPage(schema, pageId)
    .filter(({ element }) => !requested || requested.has(element.id))
    .filter(({ gates }) => !flags || gates.every(gate => passesFlagGate(gate, flags)))
    .map(({ element }) => element);
};

/**
 * A server element the page is sent without (`definition.defer`): the browser asks for its data by itself once the page
 * is up. Only a `runtime: 'server'` element is ever deferred — on anything else the field means nothing, and authoring
 * refuses it (`element-defer`).
 */
export const isDeferred = (element: Pick<Element, 'definition'>): boolean =>
  element.definition.runtime === 'server' && element.definition.defer === true;

/**
 * The server elements of a page that the page WAITS for: every one but the deferred. What a page render resolves before
 * it answers, what a whole-payload refresh asks for, and all a page's own templates (its head, its `notFound`) may read —
 * they are written before a deferred one answers.
 */
export const awaitedServerElements = (
  schema: Pick<Schema, 'flat'> & Partial<Pick<Schema, 'pages' | 'settings'>>,
  pageId: string | undefined,
  flags?: Record<string, boolean>
): Element[] => collectServerElements(schema, pageId, undefined, flags).filter(element => !isDeferred(element));

/**
 * Whether a space's server data is on: unless it turns it off (`rsc: { enabled: false }`). The page server and the
 * browser both ask here — answered apart, a space that said nothing had its data on its first page and on no page the
 * visitor went to from it.
 */
export const isServerDataOn = (schema: Pick<Schema, 'rsc'> | undefined): boolean => schema?.rsc?.enabled !== false;

/** Whether anything on this page consumes server data at all — the question both RSC gates actually ask. */
export const hasServerElements = (
  schema: Schema,
  pageId: string | undefined,
  flags?: Record<string, boolean>
): boolean => collectServerElements(schema, pageId, undefined, flags).length > 0;

/** Where the visitor is: what a template on the server reads beside the page's data, as `navigation`. */
export type ServerNavigation = {
  routeParams: Record<string, unknown>;
  queryParams: Record<string, unknown>;
  /**
   * The page's own origin, as the browser's `navigation.origin` says it: an absolute address a page's JSON-LD or picture
   * writes as `{{ navigation.origin }}/…`. Absent when the request names no host it can be built from.
   */
  origin?: string;
};

/**
 * The server provider of a page whose answer says the address shows nothing — its `notFound`, a template against
 * that answer (`{{ source.data.title is empty }}`) — by id; the page is then sent with status 404, rendered as written.
 *
 * Only `true` counts: a template that does not evaluate comes back as its own text, and a typo must leave the page
 * found rather than turn every visit into a 404.
 */
export const notFoundProvider = (
  elements: Element[],
  serverData: Record<string, unknown>,
  navigation: ServerNavigation
): string | undefined =>
  elements.find(element => {
    const template = element.attributes.notFound;

    return (
      typeof template === 'string' &&
      template !== '' &&
      Object.hasOwn(serverData, element.id) &&
      processTwigValue(template, { source: serverData[element.id], navigation }) === true
    );
  })?.id;

/**
 * What a page's own templates read — its title, its description, its `notFound`: every server provider of the page and
 * of the shells around it, by the name its descendants read it by (`apiContainer_capsule`), with its answer —
 * `navigation`, and the tenant the page was asked for in a space that serves many (`tenant`, empty where there is
 * none: a salon's page is titled by the salon). The server has them all before it writes the head, and the browser has
 * the same answers, so the two write one title.
 */
export const pageServerContext = (
  elements: Element[],
  serverData: Record<string, unknown>,
  navigation: ServerNavigation,
  tenant: unknown = {}
): Record<string, unknown> => ({
  ...Object.fromEntries(
    elements
      .filter(element => Object.hasOwn(serverData, element.id))
      .map(element => [getSourceName(element.definition.type, element.id), serverData[element.id]])
  ),
  navigation,
  tenant
});

const TEMPLATE = /\{[{%]/;

/**
 * A page's title or description as the head carries it: its words, or its template evaluated against
 * `pageServerContext`. Blank, or a template that did not evaluate — it comes back as its own text — is nothing, and the
 * deployment's own title stays: braces never reach a tab or a link preview.
 */
export const pageSeoText = (value: unknown, context: Record<string, unknown>): string | undefined => {
  if (typeof value !== 'string') {
    return undefined;
  }

  const written = TEMPLATE.test(value) ? processTwigValue(value, context) : value;
  const text = typeof written === 'string' || typeof written === 'number' ? String(written).trim() : '';

  return text === '' || TEMPLATE.test(text) ? undefined : text;
};

/**
 * Whether a page's own `notFound` — a template over `pageServerContext` — says the address shows nothing: a record
 * read by a provider the page shares with others, in its layout, which cannot say it for any one page itself. Only
 * `true` counts, as for a provider's.
 */
export const pageNotFound = (template: unknown, context: Record<string, unknown>): boolean =>
  typeof template === 'string' && template !== '' && processTwigValue(template, context) === true;

/** A JSON-LD value with its templates evaluated: one that did not evaluate, or came back blank, is left out. */
const resolvedJson = (value: unknown, context: Record<string, unknown>): unknown => {
  if (typeof value === 'string') {
    if (!TEMPLATE.test(value)) {
      return value;
    }

    const written = processTwigValue(value, context);

    return written === undefined || (typeof written === 'string' && (written.trim() === '' || TEMPLATE.test(written)))
      ? undefined
      : written;
  }

  if (Array.isArray(value)) {
    return value.map(each => resolvedJson(each, context)).filter(each => each !== undefined);
  }

  if (isRecord(value)) {
    return Object.fromEntries(
      Object.entries(value)
        .map(([key, each]) => [key, resolvedJson(each, context)] as const)
        .filter(([, each]) => each !== undefined)
    );
  }

  return value;
};

/**
 * A page's JSON-LD as the head carries it: each object, its text templates evaluated against `pageServerContext` as the
 * title's are — a detail page says the record it shows (`name: '{{ apiContainer_boxer.name }}'`). A field whose
 * template does not evaluate is left out, never written with its braces.
 */
export const pageStructuredData = (value: unknown, context: Record<string, unknown>): Record<string, unknown>[] =>
  (Array.isArray(value) ? value : [])
    .filter(isRecord)
    .map(item => resolvedJson(item, context))
    .filter(isRecord);

/** JSON in a script tag, so no value of it closes the tag: `<` is written as its escape, which JSON reads the same. */
export const jsonForScript = (value: unknown): string => JSON.stringify(value).replace(/</g, '\\u003c');

/**
 * A server element that failed, as the page server says it while developing (`devMode`): why, where the page reads it.
 * Without it the provider said only "could not be reached" — a run's session action with no `render` trigger, whose
 * `forbidden` was in a log no agent read. A deployment says nothing of it to a visitor: the element is left out.
 */
export const RSC_FAILURE = '$failed';

/** Why a server element failed, when the page server said it — or nothing. */
export const rscFailureOf = (data: unknown): string | undefined =>
  isRecord(data) && typeof data[RSC_FAILURE] === 'string' ? data[RSC_FAILURE] : undefined;

/**
 * The HTTP status a server element's address answered when it failed — a provider's `query` answered 404 — said to the
 * page in every deployment, as a browser provider's request says it: `onApiError` hands it to its flow. The status
 * alone: the answer's body stays on the server, where a deployment's own errors are not the visitor's to read.
 */
export const RSC_FAILED_STATUS = '$status';

/** The status a failed server element's address answered — or nothing. */
export const rscFailedStatusOf = (data: unknown): number | undefined =>
  isRecord(data) && typeof data[RSC_FAILED_STATUS] === 'number' ? data[RSC_FAILED_STATUS] : undefined;

/**
 * A server provider the page cannot go without (`attributes.essential`): failing — or answering nothing within what
 * the page waits — the page is drawn as the space's unavailable page where it says so (`providerFailed`,
 * `providerSlow`), in the place of the page asked. Waited for whole: never sent after the page (`rsc.deferAfterMs`).
 */
export const ESSENTIAL_ATTRIBUTE = 'essential';

export const isEssentialServerElement = (element: Pick<Element, 'attributes' | 'definition'> | undefined): boolean =>
  element?.definition.runtime === 'server' && element.attributes[ESSENTIAL_ATTRIBUTE] === true;

/** The space's essential server providers (`isEssentialServerElement`), and the page or layout each is on. */
export const essentialServerElementsOf = (flat: Schema['flat']): { id: string; rootId: string }[] =>
  Object.values(flat)
    .filter(isEssentialServerElement)
    .map(element => ({ id: element.id, rootId: element.definition.rootId }));

/**
 * How long a page server waits for a server element, in ms, unless it sets its own (`rsc.elementTimeoutMs`): past it,
 * the element is sent without its answer — and an essential one draws the unavailable page (`providerSlow`).
 */
export const DEFAULT_ELEMENT_TIMEOUT_MS = 5000;

/** Whether a server element's slice is a failure the page server said — why, or the status its address answered. */
export const isRscFailure = (data: unknown): boolean =>
  rscFailureOf(data) !== undefined || rscFailedStatusOf(data) !== undefined;

/**
 * How long a page waits for a server element with no `defer` of its own, in ms, before it is sent without it: a page
 * server's `rsc.deferAfterMs` unless it sets one. Past it, a page measured 600 ms waiting on one count read from GitHub.
 */
export const DEFAULT_DEFER_AFTER_MS = 500;

/**
 * A server element the page server sent the page without, because it had not answered by the time the page waits for
 * (`rsc.deferAfterMs`), or past its budget: the browser asks for it by itself, as it asks for one declared deferred.
 */
export const RSC_DEFERRED = '$deferred';

/** Whether a slice is the page server's word that it sent the page without the element (`RSC_DEFERRED`). */
export const rscDeferredOf = (data: unknown): boolean => isRecord(data) && data[RSC_DEFERRED] === true;

/**
 * A server element the page server drew the page's kept shell without (`prerender`): its branch is left for each visit
 * to draw with what its provider answers then (`resume`), the rest of the page kept. The server's render suspends on it
 * inside the element's own boundary; a browser never draws with it — the page brings the answer beside it.
 */
export const RSC_POSTPONED = '$postponed';

/** Whether a slice is the page server's word that the element is drawn on each visit (`RSC_POSTPONED`). */
export const rscPostponedOf = (data: unknown): boolean => isRecord(data) && data[RSC_POSTPONED] === true;

/** A page's own attributes the server evaluates before the page leaves: its head and its status. */
const PAGE_HEAD_ATTRIBUTES = [
  'seoPageTitle',
  'seoPageDescription',
  'seoImage',
  'seoImageAlt',
  'seoStructuredData',
  'notFound'
] as const;

const textsOf = (value: unknown): string[] =>
  typeof value === 'string'
    ? [value]
    : Array.isArray(value)
      ? value.flatMap(textsOf)
      : isRecord(value)
        ? Object.values(value).flatMap(textsOf)
        : [];

/**
 * Of a page's server elements, the ones the page's head or status read: a provider a title, a picture, the JSON-LD or
 * the page's `notFound` names, and one with a `notFound` of its own. They are never deferred on their own — the server
 * writes what reads them before the page leaves. Named by text, so a mention the template would not evaluate counts too:
 * one waited for in vain costs only time.
 */
export const headServerElements = (page: Element | undefined, elements: Element[]): Set<string> => {
  const texts = PAGE_HEAD_ATTRIBUTES.flatMap(name => textsOf(page?.attributes[name]));

  return new Set(
    elements
      .filter(element => {
        const { notFound } = element.attributes;
        const source = getSourceName(element.definition.type, element.id);

        return (typeof notFound === 'string' && notFound !== '') || texts.some(text => text.includes(source));
      })
      .map(element => element.id)
  );
};

/**
 * The page's awaited server elements a kept shell may go without — each drawn on every visit (`RSC_POSTPONED`) — or
 * none: all or nothing, so no answer is kept in the shell. None when the head or the status reads one
 * (`headServerElements`): what the server writes before the page leaves cannot wait for a visit's answer.
 */
export const postponableServerElements = (page: Element | undefined, awaited: Element[]): string[] => {
  if (awaited.length === 0 || headServerElements(page, awaited).size > 0) {
    return [];
  }

  return awaited.map(element => element.id);
};
