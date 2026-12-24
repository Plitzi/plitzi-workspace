import type { DocumentScroll, NotificationsSpec, CssProps } from '@plitzi/sdk-authoring';
import type { ElementRuntime, WhileRunning } from '@plitzi/sdk-shared';
import type { WorkingPlace } from '@plitzi/sdk-shared/branches';
import type { PageType, UnavailableScenario } from '@plitzi/sdk-shared/navigation';
import type { RefusalCode } from '@plitzi/sdk-shared/refusals';
import type { ElementMotion, OgType } from '@plitzi/sdk-shared/schema';
import type { PageTenant } from '@plitzi/sdk-shared/tenants';

/**
 * Where a call works: an environment — the draft, `main`, or a published one it reads — and, apart, a branch of it.
 * Carried as both all the way to the deployment's adapters, which alone keep where its documents are.
 */
export type Env = WorkingPlace;

/** CSS declarations for one selector state. Keys are kebab-case CSS properties (see plitzi://css-properties).
 *  Owned by the style engine, which is also what expands the shorthands an agent is allowed to write. */
export type { CssProps };

export interface DisplayModeCss {
  desktop?: CssProps;
  tablet?: CssProps;
  mobile?: CssProps;
}

export interface ResourceEnvelope<T> {
  stateVersion: string;
  data: T;
}

/**
 * Read projections follow a filesystem model: list cheap summaries/skeletons, then read one element's detail
 * on demand. Heavy per-element data (props, style) lives only in AIElementDetail, never in the listings.
 */

export interface AIPageSummary {
  ref: string;
  label: string;
  slug: string;
  /** The page at the space's root. Said only when it is. */
  default?: true;
  /**
   * What the page is when it is not a page at its own address (`upsertPage`'s `pageType`): the 404, maintenance or
   * unavailable page.
   */
  pageType?: Exclude<PageType, 'page'>;
  /** When the unavailable page is drawn (`upsertPage`'s `unavailableWhen`): that page's alone, every case left out. */
  unavailableWhen?: UnavailableScenario[];
  /** Whether the page is served by the published SDK runtime. A disabled page (`false`) is not routable/accessible
   *  to end users, but stays fully editable here. Said only when it is not served. */
  enabled?: false;
  /** The ref of the folder this page lives in (a PageFolder id), or undefined for a root-level page. */
  folder?: string;
  /** The layout shell this page renders inside, if any — read it as a page: `pages/{layout}`. */
  layout?: string;
  /** The container INSIDE that shell where this page's own body is placed. */
  layoutSlot?: string;
  elementCount: number;
  /**
   * Whom the page is served to, in a space that serves tenants: "required" a tenant's site, "none" the space's own —
   * its folder's word when its folder says one. Absent, both. Two pages may share a slug when they are for different
   * sites: each address draws its own.
   */
  tenant?: PageTenant;
}

/**
 * A shared layout shell: the header/sidebar/footer several pages render inside.
 *
 * It is a root of its own — not in the page list, owned by nobody — and a page points at it by `layout`. Its
 * elements are read and edited exactly like a page's: `pages/{ref}` for the skeleton, and `pageRef: "{ref}"` on
 * any element/binding/interaction op.
 */
export interface AILayoutSummary {
  ref: string;
  label: string;
  /** The pages rendered inside this shell. */
  usedBy: string[];
  /** Where each of those pages puts its own body — the container inside this shell. */
  slots: string[];
  elementCount: number;
  /** The site it is the shell of, as a page's `tenant`: a page renders only in a layout of its site, or of both. */
  tenant?: PageTenant;
}

/** A component of the space: a reusable subtree, placed on a page as an instance and edited as a root of its own. */
export interface AIComponentSummary {
  ref: string;
  label: string;
  /** What an instance hands in, each an attribute of the instance and read inside as `{{ props.<name> }}`. */
  props: Record<
    string,
    { type: string; description: string; required?: boolean; default?: unknown; options?: string[] }
  >;
  /** Elements of its tree an instance fills with its children, each child naming the one it fills (`slot`). */
  slots: string[];
  /** The root of its tree: `pageRef` for every element op inside it is the component's ref. */
  rootRef: string;
  /** How many places render it. */
  instances: number;
  elementCount: number;
}

/** A page folder in the sidebar tree. `ref` is the folder's id; pages reference it
 *  by that id via their `folder`, and nested folders via `parentId`. */
export interface AIFolder {
  ref: string;
  name: string;
  /** The address segment it adds; empty, it only groups its pages. */
  slug: string;
  parentId?: string;
  /** Whom its pages are served to, said for every page in it and in the folders inside it (`upsertFolder`). */
  tenant?: PageTenant;
}

export interface AISkeletonNode {
  ref: string;
  type: string;
  label: string;
  subType?: string;
  /** This element's version — identical to the stateVersion a direct element read or search hit returns for it. Diff
   *  it against a version you already hold to re-read (plitzi_read) only the nodes that actually changed. */
  stateVersion?: string;
  /** The class refs this node attaches on its base selector — names only, no CSS. Lets an agent map element →
   *  class straight from the page skeleton, without a per-element read just to learn which class it uses. */
  base?: string[];
  /** Class refs attached on non-base slots (slot → class refs), names only. */
  slots?: Record<string, string[]>;
  childCount: number;
  children?: AISkeletonNode[];
}

/** What a page says in its head, by `upsertPage`'s names: to search engines, and in the card of a shared link. */
export interface AIPageSeo {
  seoTitle?: string;
  seoDescription?: string;
  robots?: string;
  seoImage?: string;
  seoImageAlt?: string;
  seoType?: OgType;
  structuredData?: Record<string, unknown>[];
}

export interface AIPageSkeleton extends AIPageSeo {
  ref: string;
  label: string;
  slug: string;
  default: boolean;
  /**
   * What the page is when it is not a page at its own address (`upsertPage`'s `pageType`): the 404, maintenance or
   * unavailable page.
   */
  pageType?: Exclude<PageType, 'page'>;
  /** When the unavailable page is drawn (`upsertPage`'s `unavailableWhen`): that page's alone, every case left out. */
  unavailableWhen?: UnavailableScenario[];
  /** Whether the page is served by the published SDK runtime. A disabled page (`false`) is not routable/accessible
   *  to end users, but stays fully editable here. Defaults to true. */
  enabled: boolean;
  /** The ref of the folder this page lives in, whose slugs come before its own. Absent, it is at the root. */
  folder?: string;
  /** The layout shell this page renders inside, if any — read it as a page: `pages/{layout}`. */
  layout?: string;
  /** The container INSIDE that shell where this page's own body is placed (`upsertPage`'s `layoutContainer`). */
  layoutSlot?: string;
  /** The feature flag it exists under — 'name' while on, '!name' while off — when it is gated at all. */
  flag?: string;
  /** The page's own classes, on its root (`upsertPage`'s `style`). Absent, it wears none. */
  style?: { base: string[]; slots: Record<string, string[]> };
  /** How the document moves while the page is on it (`upsertPage`'s `documentScroll`). Absent, it scrolls as any page. */
  documentScroll?: DocumentScroll;
  /** Where the page is served in a space that serves tenants — its folder's word, else `upsertPage`'s `tenant`. Absent, at both. */
  tenant?: PageTenant;
  /** Route params bound by the slug (e.g. ":spaceId" → ["spaceId"]). Valid as {{name}} references on this page,
   *  alongside the space-level plitzi://schema-variables. */
  routeParams: string[];
  tree: AISkeletonNode[];
}

/** Every style a page uses in one payload: the class definitions its elements attach (deduplicated, with CSS)
 *  and the global element selectors that affect any element type present on the page. Collapses "what styles
 *  does this page use" to a single read, with no reliance on a shared class-naming prefix. */
export interface AIPageStyles {
  ref: string;
  definitions: AIDefinition[];
  globalStyles: AIGlobalStyle[];
}

/** Which variant each attached class/selector currently uses on this element (element.definition.initialState
 *  .styleVariant). Outer key = class ref, inner key = selector (`base` or a slot), value = variant name(s). */
export type AIStyleVariantSelection = Record<string, Record<string, string | string[]>>;

/** The element's initial (default) state overrides. `styleVariant` picks which variant of its classes is active;
 *  `visibility` hides/shows it initially. Kept minimal — the two fields agents actually set. */
export interface AIInitialState {
  styleVariant?: AIStyleVariantSelection;
  visibility?: boolean;
}

/** One data binding: connect a data `source` to the element field named by `to` (a prop, a style value, or an
 *  initial-state key, per its category). `transformers` reshape the value; `when` gates the binding. */
export interface AIBinding {
  id: string;
  to: string;
  source: string;
  transformers?: Array<{ action: string; params: Record<string, string | number | boolean>; enabled?: boolean }>;
  when?: unknown;
  enabled?: boolean;
}

/** Data bindings on an element, grouped by what they feed: element props (`attributes`), style values (`style`),
 *  or initial-state keys (`initialState`). */
export type AIBindings = Partial<Record<'attributes' | 'style' | 'initialState', AIBinding[]>>;

/**
 * What a stored step is.
 *
 * `task` only ever belongs to a SERVER ACTION, and the write vocabulary for element flows (`interactionNodeType`)
 * deliberately does not offer it. It is here because a read projects what is stored, and a page flow that somehow
 * holds one should say so rather than being shown as something it is not — the validator flags it.
 */
export type AIInteractionNodeType = 'trigger' | 'globalCallback' | 'callback' | 'utility' | 'task';

/** One step of an interaction flow, projected from the stored doubly-linked node. Order is conveyed by the
 *  position in `AIInteractionFlow.nodes`; the stored beforeNode/afterNode/flowId links are computed on write. */
export interface AIInteractionNode {
  id: string;
  title: string;
  nodeType: AIInteractionNodeType;
  action: string;
  params?: Record<string, unknown>;
  enabled?: boolean;
  when?: unknown;
  /** On a trigger: what firing it again does while its flow still runs. `skip` when absent. */
  whileRunning?: WhileRunning;
  /** Source element the callback targets (globalCallback/utility). Defaults to this element on write. */
  elementId?: string;
  preview?: Record<string, unknown>;
}

/** One interaction flow on an element: a trigger (first node) followed by the callbacks/utilities it runs, in
 *  order. `flowId` equals the trigger node id. */
export interface AIInteractionFlow {
  flowId: string;
  nodes: AIInteractionNode[];
}

export interface AIElementDetail {
  ref: string;
  type: string;
  subType?: string;
  label: string;
  pageRef: string;
  parentRef?: string;
  props?: Record<string, unknown>;
  style: { base: string[]; slots: Record<string, string[]> };
  /** CSS of the definitions referenced by `style` (keyed by class ref), inlined so an edit needs no follow-up
   *  read of each definition. Present only for refs that resolve to a definition. */
  resolvedStyle?: Record<string, AIDefinition>;
  /** Global (type 'element') styles that also affect this element because they target its type — every element of
   *  the type inherits them. Read-only here (not editable as definitions); shown so the effective CSS is complete. */
  globalStyles?: AIGlobalStyle[];
  /** Id rule (type 'id') targeting this element by its DOM `id` attribute (`#id`). Present only when the element
   *  carries an `id` that a rule matches. Edit it with the id-style tools (never as a definition). */
  idStyle?: AIIdStyle;
  /** Variant names each attached class exposes (deduped across its selectors), so the agent knows a class HAS a
   *  variant (e.g. a button class with "primary") before applying it via `initialState.styleVariant`. */
  availableVariants?: Record<string, string[]>;
  /** Where this element renders, when it is not the default 'shared'. An apiContainer reading through a connector
   *  is 'server'; one showing 'client' (or nothing) fetches from the browser instead and ignores its connector. */
  runtime?: ElementRuntime;
  /** How long the page waits for a server element's data, when it says: `true` never, `false` always. */
  defer?: boolean;
  /** The feature flag it exists under — 'name' while on, '!name' while off — when it is gated at all. */
  flag?: string;
  /** The `id` it carries in the DOM, which a link to `/page#anchor` lands on. */
  anchor?: string;
  /** How it enters and moves (`upsertElement`'s `motion`), as it is written. */
  motion?: ElementMotion;
  /** The suggestions a person said this element does well without, by code. */
  quiet?: string[];
  /** Which variant/visibility this element applies today (element.definition.initialState). */
  initialState?: AIInitialState;
  /** Data bindings on this element, grouped by category. */
  bindings?: AIBindings;
  /** Interaction flows on this element (event → ordered callbacks). */
  interactions?: AIInteractionFlow[];
  childRefs?: string[];
}

/** A global element style (a type 'element' StyleItem): its CSS applies to every element whose type equals
 *  `appliesToType`. It is not an addressable class definition — editing it would change every such element. */
export interface AIGlobalStyle extends AIDefinition {
  appliesToType: string;
}

/** An id rule (a type 'id' StyleItem): its CSS targets the single element whose DOM `id` equals `targetId`
 *  (the CSS equivalent of `#id { … }`). Style one element by giving it an `id` attribute and writing this rule;
 *  prefer a class definition when the styling could be reused. */
export interface AIIdStyle extends AIDefinition {
  targetId: string;
}

/** How a slot looks inside an ancestor wearing that class: always (per breakpoint), or in its states or variants. */
export interface AIAncestorCondition extends DisplayModeCss {
  states?: Record<string, DisplayModeCss>;
  variants?: Record<string, DisplayModeCss>;
}

/** A pseudo-element of a selector (`before`, `after`, `placeholder`…): its rules per breakpoint, and in its states. */
export interface AIPseudo extends DisplayModeCss {
  states?: Record<string, DisplayModeCss>;
}

/** A variant: its rules per breakpoint, its states and its pseudo-elements. */
export interface AIVariant extends AIPseudo {
  pseudos?: Record<string, AIPseudo>;
}

/** The rules under a condition of the page (`motion-reduce`, `container (max-width: 30rem)`), as a variant has them. */
export type AICondition = AIVariant;

export interface AIDefinitionSlot extends DisplayModeCss {
  states?: Record<string, DisplayModeCss>;
  variants?: Record<string, AIVariant>;
  ancestors?: Record<string, AIAncestorCondition>;
  pseudos?: Record<string, AIPseudo>;
  conditions?: Record<string, AICondition>;
}

export interface AIDefinition extends AIDefinitionSlot {
  ref: string;
  slots?: Record<string, AIDefinitionSlot>;
}

export type StyleVariableCategory = 'color' | 'spacing' | 'shadow' | 'custom';

export type StyleVariableValue = string | number | { light?: string; dark?: string; default?: string };

export interface AIStyleVariable {
  name: string;
  reference: string;
  value: StyleVariableValue;
}

export interface AISchemaVariable {
  name: string;
  reference: string;
  category: string;
  type: string;
  value: string | number | boolean;
  subValues?: Array<{ when: unknown; value: string | number | boolean }>;
}

/** Space-level settings: the arbitrary global CSS (`customCss`), state persistence, and the user/auth provider
 *  configuration. Every field is optional — a patch changes only the keys it sends. */
export interface AISettings {
  /** The space's own global CSS — without the notifications' rule (`notifications`). */
  customCss?: string;
  /** How the toasts an `addNotification` step shows look: colours and shape, any CSS value. */
  notifications?: NotificationsSpec;
  /** Keep `runtime.state` — what `setState` writes — across reloads, filed under whoever is signed in. */
  keepState?: boolean;
  stateStorage?: 'localStorage' | 'sessionStorage';
  /** Top-level state keys never kept, even with `keepState` on. */
  transientState?: string[];
  /** The only top-level state keys kept, with `keepState` on — the other way round from `transientState`. */
  keptState?: string[];
  /** Kept keys the first paint shows, kept in a cookie too so the server renders with them. Small values only. */
  paintedState?: string[];
  /** Kept keys that are the browser's rather than the account's, which no change of account takes away. */
  browserState?: string[];
  /** `basic` covers any HTTP+JSON backend by configuration; anything else is a name someone registered. */
  userProvider?: 'basic' | 'custom' | '' | (string & {});
  tokenStorage?: 'localStorage' | 'sessionStorage' | '';
  loginUrl?: string;
  userUrl?: string;
  refreshUrl?: string;
  logoutUrl?: string;
  detailsPath?: string;
  tokenPath?: string;
  refreshTokenPath?: string;
  expirationTimePath?: string;
  refreshExpirationTimePath?: string;
  sessionHintCookie?: string;
  sessionExchangeUrl?: string;
  sessionGate?: 'optimistic' | 'strict';
  sessionRevalidateSeconds?: number;
}

export interface ValidationError {
  /** Why, as a code of the one list the CLI's refusals share (`plitzi explain <code>`). */
  code: RefusalCode;
  path: string;
  message: string;
  hint: string;
  validValues?: unknown[];
}
