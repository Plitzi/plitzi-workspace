import type { InteractionCallbackParamValues, InteractionCallbackType } from './InteractionTypes';
import type { ChannelDeclarations } from './RealtimeTypes';
import type { SnippetStyle } from './SnippetTypes';
import type { SpaceTests } from './TestTypes';
import type { BuiltinParam } from '../authoring/paramSpec';
import type { RuleGroup } from '../conditions/types';
import type { AiCrawlerKind } from '../schema/aiCrawlers';
import type { ElementMotion } from '../schema/motion';
import type { TenantsContract } from '../tenants/contract';
import type { PageTenant } from '../tenants/pageTenant';

/** The `when` guard a binding, a flag rule and a sub-value are written with: part of the document, so exported with it. */
export type { RuleGroup };

// RSC
export type ElementRuntime = 'server' | 'client' | 'shared';

/**
 * When an element's CONTENTS are mounted, relative to its own `visibility`.
 *
 * About the subtree, never about the element itself: whatever a hidden element registers — a modal's `openModal`
 * callback, a form's source, an interaction trigger — is registered by the element, so an element that stops
 * rendering is an element nothing can ever show again. The shell always renders; what these decide is its items.
 *
 * - `eager` (default): always mounted. Right for an element that is on screen almost always — deferring it would only
 *   add a render cycle between the page loading and the page appearing — and for a hidden element whose contents
 *   have to be in the server's HTML: a section a search engine should read, a panel a CSS-only accordion opens
 *   without the SDK's help.
 * - `lazy`: mounted the first time it is shown, and kept from then on. The one for elements that start hidden by
 *   nature, and those declare it themselves — a modal or a dialog nobody opens costs nothing, and one that has been
 *   opened keeps what the visitor typed into it.
 * - `visible`: mounted only while shown. Pays the build cost on every reveal and drops the subtree's state on
 *   every hide — worth it for contents that are expensive to KEEP (a live map, a video, a polling source).
 */
export type ElementLoadStrategy = 'eager' | 'lazy' | 'visible';

export type SchemaRsc = {
  enabled?: boolean;
  /** Wire protocol for RSC updates. 'json' is the default (data-only). 'stream' uses the RSC wire format (requires react-server condition). */
  transport?: 'json' | 'stream';
};

// FlatMap
export type DropPosition = 'top' | 'bottom' | 'left' | 'right' | 'inside' | 'custom';

export type BindingCategory = 'attributes' | 'style' | 'initialState';

export type BindingTransformer = {
  action: string;
  /**
   * Mostly text, and not only: a param the builder draws as a checkbox (`styleVariant`'s `append`) is stored as the
   * boolean it is, and the transformer reads it as one — `if (!append)`. Writing `"false"` there would read as true.
   */
  params: Record<string, string | number | boolean>;
  enabled?: boolean;
};

export type ElementBinding = {
  id: string;
  source: string;
  transformers?: BindingTransformer[];
  when?: RuleGroup;
  enabled?: boolean;
  to: string;
};

/**
 * What a trigger does when it fires again while the flow it started is still running.
 *
 * - `skip` (the default): the new firing is ignored — what keeps a double click from submitting twice.
 * - `parallel`: every firing runs its own flow, at the same time.
 * - `queue`: every firing runs, one after another, in the order they came — none lost, none overlapping.
 * - `latest`: every firing runs, and the run before it stops — it starts no further step, and the step it is waiting
 *   on stops if it can (a server action, a request). A search as you type: only the last question is answered.
 */
export type WhileRunning = 'skip' | 'parallel' | 'queue' | 'latest';

export const WHILE_RUNNING_MODES: readonly WhileRunning[] = ['skip', 'parallel', 'queue', 'latest'];

export type ElementInteraction<T extends Record<string, unknown> = Record<string, unknown>> = {
  id: string;
  title: string;
  type: InteractionCallbackType;
  action: string;
  params: InteractionCallbackParamValues<T>;
  preview: Record<string, unknown>;
  // The element the step is registered on: an element id for a `callback`/`trigger`, the source module for a
  // `globalCallback` (e.g. `space`/`state`). A `utility` is resolved by its action alone (`utility[action]`) and is
  // registered on NO element, so its elementId is null.
  elementId: Element['id'] | null;
  beforeNode: string;
  afterNode: string;
  flowId: string;
  enabled: boolean;
  when?: RuleGroup;
  /** On a trigger only: what a firing does while this flow is still running. `skip` when absent. */
  whileRunning?: WhileRunning;
};

/**
 * What a feature flag gates an element on: it exists only while the flag `name` resolves to `is`.
 *
 * Not a visibility. A hidden element is still rendered, its markup still in the page; a gated one whose flag says no
 * is not rendered at all — not on the server, not in the browser, not its subtree — and the data of its server
 * elements is not resolved. Its declaration still travels with the space's document, as every element's does, so a
 * flag switches a feature off; it does not keep it secret. `is: false` is the other half of a rollout: the old
 * version, shown until the flag turns on.
 * On a page, a flag that says no makes the page not found.
 */
export type ElementFlagGate = { name: string; is: boolean };

export type ElementDefinition = {
  rootId: Element['id'];
  label: string;
  type: string;
  parentId?: Element['id'];
  items?: Element['id'][];
  styleSelectors: { base: string; [selector: string]: string };
  bindings?: Partial<Record<BindingCategory, ElementBinding[]>>;
  interactions?: Record<string, ElementInteraction>;
  initialState?: {
    // example - styleVariant: { class1: { base: 'primary', selectorA: 'secondary', selectorB: ['primary', 'xs'] } }
    styleVariant?: Partial<Record<string, Partial<Record<string, string | string[]>>>>;
    styleSelectors?: ElementDefinition['styleSelectors'];
    visibility?: boolean;
    [key: string]: unknown;
  };
  /** Where this element is rendered. 'server' = SSR only, 'client' = browser only, 'shared' = both (default). */
  runtime?: ElementRuntime;
  /**
   * Whether the page waits for a `runtime: 'server'` element's data:
   *
   * - `true`: never — the page is sent without it, and the browser asks for it once the page is up, loading until it
   *   lands. For what is supplemental and slow (a count read from another site, a report).
   * - left out: up to the deployment's `rsc.deferAfterMs` (500 ms by default); one slower is sent without, as if `true`.
   * - `false`: always, up to the element's budget — for what a search engine must read in the page.
   *
   * What the page's head or status reads (its title, JSON-LD, `notFound`) is always waited for.
   */
  defer?: boolean;
  /** When this element's items are mounted, relative to its `visibility`. See {@link ElementLoadStrategy}. */
  loadStrategy?: ElementLoadStrategy;
  /** The feature flag this element exists under. See {@link ElementFlagGate}. */
  flag?: ElementFlagGate;
  /**
   * The `id` this element carries in the DOM, so a link to `/page#anchor` lands on it — `data-id` names the element
   * for the platform, this names it for the URL. One per rendered page, layouts included (`isAnchor`).
   */
  anchor?: string;
  /** How it arrives and whether it keeps moving, played by the SDK's stylesheet. See {@link ElementMotion}. */
  motion?: ElementMotion;
  /**
   * The codes of the suggestions this element is not offered, because it is written this way on purpose —
   * `['repeated-shape']`. Read by the one place suggestions are made (`suggestSpace`), so authoring, the builder and
   * the MCP leave out the same ones. Never a problem's code.
   */
  quiet?: string[];
};

/**
 * An element, keyed by the one name it answers to.
 *
 * `id` is that name: the `flat` key, what `parentId`/`items`/`rootId` point at, the `<type>_<id>` a binding's source
 * is built from, and the target an interaction wires to. It is chosen — typed by a person in the builder's tree,
 * written by an agent, or minted as `<type>-<n>` — never an opaque generated handle, so the key an author writes
 * down is the key the runtime resolves. `definition.label` stays free display text and wires nothing.
 */
export type Element<TAttributes extends Record<string, unknown> = Record<string, unknown>> = {
  id: string;
  attributes: TAttributes & { subType?: string };
  definition: ElementDefinition;
};

type SchemaVariableBase<TType extends string, TValue> = {
  name: string;
  category: string;
  type: TType;
  value: TValue;
  subValues: { when: RuleGroup; value: TValue }[];
};

export type SchemaVariable =
  | SchemaVariableBase<'number', number>
  | SchemaVariableBase<'checkbox' | 'switch', boolean>
  | SchemaVariableBase<'text' | 'email' | 'password' | 'select' | 'select2' | 'textarea' | 'color', string>;

/** What a variable holds once resolved: a number, a switch's state or text. */
export type SchemaVariableValue = SchemaVariable['value'];

/** Every type a space's variable may be, as the builder offers them. */
export const SCHEMA_VARIABLE_TYPES = [
  'text',
  'number',
  'email',
  'password',
  'select',
  'select2',
  'checkbox',
  'textarea',
  'color',
  'switch'
] as const satisfies readonly SchemaVariable['type'][];

export const isSchemaVariableType = (value: unknown): value is SchemaVariable['type'] =>
  typeof value === 'string' && (SCHEMA_VARIABLE_TYPES as readonly string[]).includes(value);

/** What a variable of a type holds, and each of its sub-values: a number, a switch's state, or text. */
export const schemaVariableValueKind = (type: SchemaVariable['type']): 'number' | 'boolean' | 'string' =>
  type === 'number' ? 'number' : type === 'checkbox' || type === 'switch' ? 'boolean' : 'string';

/** A value a flag takes where its `when` matches. The first rule that matches decides. */
export type SchemaFlagRule = { when: RuleGroup; value: boolean };

/**
 * A feature flag the space declares, under the name it is read by: `{{ flags.newCheckout }}`.
 *
 * Read with the document, stored apart from it: each environment has one set, shared by every revision it serves, so a
 * flag is turned without a new revision and a rollback keeps the flags as they are. A revision keeps a copy of the flags
 * it was published with, read only when the environment's own cannot be. The draft (`main`) applies whatever it says
 * now; a published environment, what was last published to it. Its rules see the environment, the host, the URL and
 * who is visiting (`user.authenticated`, `user.email`, `user.username`, `user.roles`). Whoever runs the space may
 * override the answer — the server it is rendered by, then the SDK embedding it, then a tester with the dev tools —
 * but only for flags declared here.
 */
export type SchemaFlag = {
  description?: string;
  /** The answer when no rule matches — and no rollout takes the visitor in. */
  value: boolean;
  rules: SchemaFlagRule[];
  /**
   * A gradual rollout, read when no rule matches: `percent` of the visitors (0–100) get `value`, the rest the flag's own
   * `value`. Each visitor is kept in their place by a cookie, so raising the percent keeps everyone who was in.
   */
  rollout?: SchemaFlagRollout;
};

/** A share of the visitors a flag answers `value` for, when none of its rules matched. */
export type SchemaFlagRollout = { percent: number; value: boolean };

export type PageFolder = {
  id: string;
  name: string;
  /** The address segment it adds before its pages' slugs; empty, it only groups them and adds nothing. */
  slug: string;
  parentId?: PageFolder['id'];
  /**
   * Whom its pages are served to, in a space that serves tenants (`PageTenant`): said here, it is said of every page
   * in it and in the folders inside it, whatever a page says itself — a tenant's folder holds only tenants' pages.
   */
  tenant?: PageTenant;
};

/**
 * A prop a component declares, as the document stores it: the part of a `BuiltinParam` that survives JSON — no `when`
 * guard and no `builderType` worked out from other params, which are functions and only ever live in code.
 */
export type ComponentProp = Pick<
  BuiltinParam,
  'type' | 'description' | 'default' | 'options' | 'required' | 'label' | 'optionLabels' | 'elementType'
>;

/**
 * A reusable subtree of the space: declared once, placed on any page as an instance (a `reference` element with
 * `referenceType: 'component'`), and versioned, published and copied with the space because it is part of it.
 *
 * Its tree is a `flat` of its own rather than roots inside `schema.flat`: that one is the tree of the pages, and a
 * component belongs to none. Ids are still one namespace across every tree, so an id alone says which tree it is in.
 */
export type SpaceComponent = {
  /** The key it is stored under, and what an instance names in `referenceId`. */
  id: string;
  label?: string;
  /** The page folder the builder files it under. It routes nothing: a component has no URL of its own. */
  folder?: string;
  /** What an instance hands in, each as an attribute of the instance; read inside as `{{ props.<name> }}`. */
  props?: Record<string, ComponentProp>;
  /** Elements of `flat` an instance fills with its children, each child naming the one it goes in (`slot`). */
  slots?: Element['id'][];
  rootId: Element['id'];
  /** `rootId` with no parent, and everything under it. */
  flat: Record<Element['id'], Element>;
};

/** What a component declares, apart from its tree: the part an update may change. */
export type SpaceComponentDeclaration = Pick<SpaceComponent, 'label' | 'folder' | 'props' | 'slots'>;

/** How a redirect answers: moved for now (302), or for good (301) — what a search engine moves its listing for. */
export type RedirectStatus = 301 | 302;

/** An address no page answers any more, and where its visitors go on to. */
export type SpaceRedirect = {
  /** The old address, as visitors ask for it: `/pricing`, `/blog/{{slug}}`, `/old/*`. */
  from: string;
  /**
   * A page by its id, which the redirect follows wherever it moves (`plans`, `plans#yearly`); an address of the site
   * (`/files/menu.pdf`), or another site's. A parameter of the old address is written in: `/articles/{{slug}}`.
   */
  to: string;
  /** Left out, 302: a browser asks again each time, so it may be taken back. */
  status?: RedirectStatus;
};

export type Schema = {
  flat: Record<string, Element>;
  definition: { name: string; permanentUrl: string };
  variables: SchemaVariable[];
  /** The space's tests, kept with it and run against it: a snapshot and a publish need them passing. */
  tests?: SpaceTests;
  /** Keyed by the name each is read by. A space that declares none has none — documents written before flags too. */
  flags?: Record<string, SchemaFlag>;
  settings: {
    keepState?: boolean;
    stateStorage?: 'localStorage' | 'sessionStorage';
    /**
     * Keys of `runtime.state` that are never kept, even with `keepState` on: they are not written, not brought back,
     * and a value one of them already holds survives the moment the rest is restored. For state that must start fresh
     * on every visit — a demo, a panel somebody left open, a step of a walkthrough. Top-level keys, as `setState`
     * writes them.
     */
    transientState?: string[];
    /**
     * The only keys of `runtime.state` kept, with `keepState` on — the rest start fresh on every visit: a dismissed notice
     * kept, a page's every other key left alone. The other way round from `transientState`, which names the keys to
     * leave out; a space says one of the two. Top-level keys, as `setState` writes them.
     */
    keptState?: string[];
    /**
     * Keys of `runtime.state` the first paint depends on — the tool a toolbar shows, a name in an avatar — kept in a
     * cookie as well as in `stateStorage`, so the server renders with them and the page does not swap them in after
     * hydration. Small values only: the cookie travels with every request and holds at most a few kilobytes. Needs
     * `keepState`; a key cannot be both painted and transient. Top-level keys, as `setState` writes them.
     */
    paintedState?: string[];
    /**
     * Kept keys of `runtime.state` that are the browser's rather than whoever is signed in — the cookie consent, a choice
     * made of the browser itself: kept in an entry of their own, and not taken away by signing in, out, or as somebody
     * else, which forgets the rest of what the previous owner kept. Needs `keepState`; a key cannot be both the browser's
     * and transient. Top-level keys, as `setState` writes them.
     */
    browserState?: string[];
    /**
     * The space's `/robots.txt`, as search engines read it: what they may crawl, and where its sitemap is. Left out, the
     * server answers that everything may be — `User-agent: *` then `Allow: /`. A page kept out of search says it on the
     * page (`robots: 'noindex'`): a crawler barred from a page by this file never reads that page's own word.
     */
    robotsTxt?: string;
    /**
     * Where the addresses no page answers any more go on to. A page always wins over a redirect from its address. A page
     * moved in the builder or by an agent leaves one behind on its own (`keepAddresses`).
     */
    redirects?: SpaceRedirect[];
    /**
     * The site's `/.well-known/security.txt` (RFC 9116), as a researcher who found a flaw reads it: where to write
     * (`Contact:`), until when the text holds (`Expires:`), and anything else the RFC names. Left out, the address answers
     * 404 — a site that says nothing is not given words it did not write.
     */
    securityTxt?: string;
    /**
     * The space's `/llms.txt` (llmstxt.org), as an assistant reads it to find its way around: the site's name, what it
     * is, and a link to each page with what it is for. Left out, the server writes one from the pages the sitemap lists
     * — each page's SEO title and description. A space that keeps `assistants` out (`blockAiCrawlers`) answers 404:
     * an index for them would invite what the site refuses.
     */
    llmsTxt?: string;
    /**
     * The kinds of AI crawler kept out of the whole site, each its owner's to decide (`AI_CRAWLERS`): `training` (GPTBot,
     * ClaudeBot, Google-Extended…), `assistants` fetching a page for a person (ChatGPT-User, Claude-User…) and AI
     * `search` indexes (OAI-SearchBot, PerplexityBot…). `/robots.txt` says `Disallow: /` to each agent of each kind named,
     * after whatever `robotsTxt` says. Search engines keep reading it. Left out, nobody is kept out.
     */
    blockAiCrawlers?: AiCrawlerKind[];
    /**
     * A move from page to page drawn as one view becoming the next (the browser's view transitions): the pages cross-fade,
     * and an element named the same on both by CSS — `view-transition-name: fighter-portrait` — moves from where it was
     * to where it lands. Where the browser has none, or the visitor asks for less motion, the page changes at once.
     */
    viewTransitions?: boolean;
    /**
     * The site's name where a link to it is shown — a chat's preview, a search result — beside each page's own title
     * (`og:site_name`).
     */
    siteName?: string;
    /**
     * The page of the space a page withheld from its visitor shows instead of the platform's refusal — by its id: drawn
     * inside the withheld page's own layout and sent with the same 401 or 403; `auth.isAuthenticated` tells "sign in" from "not
     * yours" there, as on any page. Left out, the platform's few words. A page with an `access` of its own cannot be it.
     */
    withheldPage?: string;
    /**
     * Sends the whole space with every page instead of in parts — the page's own elements and its layouts', the rest
     * fetched as a link to it is followed. For a space whose pages read each other's elements at run time.
     */
    wholeDocument?: boolean;
    /** The language its pages are written in, as a language tag (`en`, `es-MX`): `<html lang>` and `og:locale`. */
    language?: string;
    /** The tab's icon: a file of the site (`/favicon.svg`) or an address (`https://…`). Left out, Plitzi's. */
    favicon?: string;
    /**
     * The picture a link to a page shows when the page names none of its own — a chat's preview card, a post. A file of
     * the site or an address, about 1200×630; each page's `seoImage` wins over it.
     */
    shareImage?: string;
    /**
     * The colour a phone's browser paints around the page (`<meta name="theme-color">`): one colour, or one a scheme.
     */
    themeColor?: string | { light?: string; dark?: string };
    customCss: string;
    /**
     * The roles a signed-in visitor may hold in this space, each with the permissions it gives:
     * `{ author: ['postPublish'] }`. They are what an action's `access: 'role'` and a page's `can()` are answered from
     * — a visitor holds exactly the permissions of their roles here, never those of their account anywhere else.
     *
     * Declared by the space, so they are published, versioned and exported with it. WHO holds which is not: that is a
     * list of people, kept by the platform the space runs on, and never part of a document anybody can read.
     */
    visitorRoles?: Record<string, string[]>;
    /**
     * A space that serves many tenants: what each may brand and the roles their people hold in it.
     * Which tenants exist, where each is reached and where they are kept is the deployment's, never the document's.
     */
    tenants?: TenantsContract;
    /** `basic` covers any HTTP+JSON backend by configuration; anything else is a name someone registered. */
    userProvider?: 'basic' | 'custom' | '' | (string & {});
    tokenStorage?: 'localStorage' | 'sessionStorage' | '';
    loginUrl?: string;
    userUrl?: string;
    refreshUrl?: string;
    logoutUrl?: string;
    /** Where the person's sessions end on every device (`{ scope }` posted): `authLogoutEverywhere`'s, for `basic`. */
    revokeUrl?: string;
    detailsPath?: string;
    tokenPath?: string;
    refreshTokenPath?: string;
    expirationTimePath?: string;
    refreshExpirationTimePath?: string;
    /**
     * Name of a readable (non-httpOnly) cookie your backend sets alongside its session cookie, whose value is
     * `<access expiry>.<refresh expiry>` in unix seconds. It carries no credential — only when the session dies —
     * and it is what lets a page answer "is anyone signed in here?" with no request at all, including the answer
     * "no". Without it, a first load with empty storage has to ask the backend to find out.
     */
    sessionHintCookie?: string;
    /**
     * Where to hand a credential this browser obtained on its own, so the rendering server can establish a session
     * of its own for it. Declaring it is how a space says "my sign-in happens in the browser" — a client-side
     * identity provider (Auth0 and the like) leaves the server rendering pages as a guest while the browser knows
     * who this is, and the page changes under the visitor as it hydrates. Leave empty when your backend issues the
     * session itself, which is the case whenever `loginUrl` is your own API.
     */
    sessionExchangeUrl?: string;
    /**
     * Where a sign-in that owed a second factor is completed: a password the backend answered with `mfaRequired` and
     * an `mfaToken` resolves `auth.login` to `{ ok: false, reason: 'mfa', mfaToken }`, and `auth.login` with `mode:
     * 'mfa'` posts `{ mfaToken, code }` here and adopts the session it answers with. Leave empty when the backend has
     * no second factor.
     */
    mfaUrl?: string;
    /**
     * What to do on a page that requires a session while the stored one is being re-checked. `optimistic` (the
     * default) renders from the stored session and signs out if the check disagrees; `strict` waits for the answer,
     * trading a round trip for never showing a signed-in page to someone whose session has just ended.
     */
    sessionGate?: 'optimistic' | 'strict';
    /** How old a confirmation may get before the SDK re-checks on the next focus. Defaults to 300. */
    sessionRevalidateSeconds?: number;
    /**
     * Lets the published site open the dev tools — elements, state, interactions — for anybody who visits it.
     *
     * The same `debugMode` the SDK and the page server take, answered by the space: read by a page server that left the
     * decision open. A server that sets its own `debugMode` decides for every space it renders, and an explicit
     * `false` there cannot be turned around from here. Never `devMode`, which makes a deployment a development server.
     */
    debugMode?: boolean;
    /**
     * Values the space computes once and reads everywhere, by name: `{ xp: '{{ state.favourites|length * 10 }}' }` is
     * read as `{{ computed.xp }}` in any binding, attribute or step. Each is a template over the global sources and the
     * values declared before it (`computed.<earlier>`), re-evaluated when any of them changes. A template that is one
     * `{{ expression }}` gives its value (a number, a list); anything else gives text.
     */
    computed?: Record<string, string>;
    /**
     * The realtime channels the space offers, by topic pattern: `{ 'board:{id}': { access: { mode: 'public' } } }`.
     * A page subscribes to and publishes on a topic one of them matches, and on nothing else.
     */
    channels?: ChannelDeclarations;
  };
  rsc?: SchemaRsc;
  pages: Element['id'][];
  pageFolders: PageFolder[];
  components: Record<SpaceComponent['id'], SpaceComponent>;
  /**
   * Only in a document a page server sends in parts (`splitSchema`): the roots — pages and layouts — whose elements are
   * not in `flat` yet, each by the name of the part that holds them, fetched before a page that needs it is drawn; `''`
   * for one this visitor is not sent, which only the server can draw. Absent, the document is whole: the SDK alone, the
   * builder, the MCP and a static deploy never see it.
   */
  parts?: Record<string, string>;
};

export type SchemaContextValue = {
  definition?: { rootId: string }; // for snippets
  // When is main Schema in builder
  dispatchSchema?: unknown;
  schemaUpdate?: (newSchema: SchemaRaw, fromSubscriptions?: boolean) => void;
  schemaAddElement?: (
    to: string,
    data: Element,
    dropPosition?: DropPosition,
    initialItems?: Record<string, Element>,
    variables?: SchemaVariable[],
    fromSubscriptions?: boolean
  ) => void;
  schemaUpdateElement?: (element: Element, fromSubscriptions?: boolean) => void;
  schemaRenameElement?: (elementId: Element['id'], id: Element['id'], fromSubscriptions?: boolean) => void;
  schemaUpdateElements?: (elements: Element[], fromSubscriptions?: boolean) => void;
  schemaMoveElement?: (
    from: string,
    to: string,
    elementId: string,
    dropPosition?: DropPosition,
    fromSubscriptions?: boolean
  ) => void;
  schemaCloneElement?: (elementId: string, targetId?: string, fromSubscriptions?: boolean) => void;
  schemaRemoveElement?: (elementId: string, fromSubscriptions?: boolean) => void;
  schemaAddComponent?: (
    component: SpaceComponent,
    from?: { elementId: Element['id']; instanceId: Element['id'] },
    fromSubscriptions?: boolean
  ) => void;
  schemaUpdateComponent?: (
    componentId: SpaceComponent['id'],
    declaration: SpaceComponentDeclaration,
    fromSubscriptions?: boolean
  ) => void;
  schemaRemoveComponent?: (componentId: SpaceComponent['id'], fromSubscriptions?: boolean) => void;
  schemaDetachInstance?: (instanceId: Element['id'], fromSubscriptions?: boolean) => void;
  schemaAddPage?: (page: Element, fromSubscriptions?: boolean, initialItems?: Element[]) => Promise<void>;
  schemaHomePage?: (pageId: string, fromSubscriptions?: boolean) => void;
  schemaUpdatePage?: (page: Element, fromSubscriptions?: boolean) => void;
  schemaRemovePage?: (pageId: string, fromSubscriptions?: boolean) => void;
  schemaAddPageFolder?: (pageFolder: PageFolder, fromSubscriptions?: boolean) => Promise<void>;
  schemaUpdatePageFolder?: (pageFolder: PageFolder, fromSubscriptions?: boolean) => void;
  schemaRemovePageFolder?: (pageFolderId: string, fromSubscriptions?: boolean) => void;
  schemaAddVariable?: (variable: SchemaVariable, fromSubscriptions?: boolean) => void;
  schemaUpdateVariable?: (variable: SchemaVariable, fromSubscriptions?: boolean) => void;
  schemaRemoveVariable?: (name: string, fromSubscriptions?: boolean) => void;
  schemaSetFlag?: (name: string, flag: SchemaFlag, fromSubscriptions?: boolean) => void;
  schemaRemoveFlag?: (name: string, fromSubscriptions?: boolean) => void;
  schemaAddSnippet?: (
    to: string,
    data: Element,
    dropPosition?: DropPosition,
    initialItems?: Record<string, Element>,
    style?: SnippetStyle,
    variables?: SchemaVariable[],
    fromSubscriptions?: boolean
  ) => void;
  schemaUpdateSettings?: (value: string | number | boolean, path?: string, fromSubscriptions?: boolean) => void;
};

// Raw

/** The fields of a definition an element may go without — absent in a document, `null` from GraphQL. */
type OptionalDefinitionKey =
  | 'parentId'
  | 'items'
  | 'bindings'
  | 'interactions'
  | 'initialState'
  | 'runtime'
  | 'defer'
  | 'loadStrategy'
  | 'flag'
  | 'anchor'
  | 'motion'
  | 'quiet';

/**
 * An element as it arrives on the wire. GraphQL answers every field a query names, so one the element does not have
 * comes back `null` — where the element itself has nothing. `schemaFromWire` drops them on arrival.
 */
export type WireElement = Omit<Element, 'definition'> & {
  definition: Omit<ElementDefinition, OptionalDefinitionKey> & {
    [K in Exclude<OptionalDefinitionKey, 'motion'>]?: ElementDefinition[K] | null;
  } & {
    /** Every field the query names, `null` where the motion has none. */
    motion?: { [K in keyof ElementMotion]?: ElementMotion[K] | null } | null;
  };
};

export type SchemaRaw = {
  definition: Schema['definition'];
  flat: WireElement[];
  variables: SchemaVariable[];
  flags?: Schema['flags'];
  settings: Schema['settings'];
  rsc?: Schema['rsc'];
  pages: Element['id'][];
  pageFolders: PageFolder[];
  components: Schema['components'];
};
