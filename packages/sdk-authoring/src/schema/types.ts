import type { Suggestion } from './advice';
import type { VisibleCondition } from './bindings';
import type { SuggestionCode } from './codes';
import type { SpaceHandles } from './handles';
import type { KeyframesSpec } from './keyframes';
import type { NotificationsSpec } from './notifications';
import type {
  AncestorSpec,
  ClassList,
  ConditionSpec,
  CssSpec,
  ElementClassList,
  PseudosSpec,
  StatesSpec,
  StyleDeclaration,
  StyleSpec,
  VariantSpec
} from '../style';
import type { DocumentScroll } from '@plitzi/sdk-elements/elements/declarations';
import type { SchemaValidationError } from '@plitzi/sdk-schema';
import type {
  BindingCategory,
  ChannelDeclarations,
  ComponentProp,
  ElementBinding,
  ElementInteraction,
  ElementLoadStrategy,
  ElementRuntime,
  InteractionCallbackPreviews,
  Schema,
  SchemaVariable,
  SpaceFont,
  SpaceRedirect,
  Style,
  StyleVariables,
  Snippet,
  SpaceTests
} from '@plitzi/sdk-shared';
import type { ParamSpec } from '@plitzi/sdk-shared/authoring';
import type { PageType, UnavailableScenario } from '@plitzi/sdk-shared/navigation';
import type { ElementMotion, OgType } from '@plitzi/sdk-shared/schema';
import type { PageTenant } from '@plitzi/sdk-shared/tenants';

/**
 * What an author declares, as opposed to what a document stores.
 *
 * A space is two documents of deeply cross-referenced ids: every element carries its own id, its parent's, its
 * root's and the name of a style selector that has to exist in three breakpoint maps, and an interaction is a
 * linked list threaded through `beforeNode`/`afterNode`. None of that is a decision — it is bookkeeping, and it is
 * derived. What is left here is what a person actually chooses: a tree, some CSS, what happens on click.
 */

/** A step in an interaction flow. The chaining, ids and flow id are derived; this is what the author decides. */
export interface StepSpec {
  /**
   * What later steps call this one by.
   *
   * A flow's scope is keyed by node id, so `{{ publish.output.url }}` resolves only when the step that produced it
   * is named `publish`. Left out, the id is derived from the step's position — unique, and nothing an author can
   * write down, which is the same as saying a step's result is unreachable.
   */
  id?: string;
  type: ElementInteraction['type'];
  action: string;
  title?: string;
  params?: Record<string, unknown>;
  preview?: Record<string, unknown>;
  /** The id of the element the step is registered on. Utilities are resolved by action alone and take none. */
  on?: string;
  when?: ElementInteraction['when'];
  enabled?: boolean;
  /** On a trigger: what firing it again does while its flow still runs. See {@link whileRunning}. */
  whileRunning?: ElementInteraction['whileRunning'];
}

/**
 * One binding of an element, in its long form: where a value comes from (`source`), what receives it (`to`), and how it
 * is turned on the way (`template`, `transformers`) — what `bind: [...]` and `bindTemplate` write.
 */
export interface BindingSpec {
  /** Attribute, style property or state key that receives the value. */
  to: string;
  /**
   * Where the value comes from.
   *
   * Normally `<id>.<field>` — the name YOU gave the element, and the source prefix is looked up from what that
   * element publishes. The four globals (`variables`, `navigation`, `auth`, `state`) are named as themselves, and
   * a source written in full (`apiContainer_posts.data`) is left alone but checked.
   */
  source: string;
  category?: BindingCategory;
  transformers?: ElementBinding['transformers'];
  when?: ElementBinding['when'];
  enabled?: boolean;
}

/**
 * Bindings, in either of the two forms.
 *
 * The map is the common case and the short one — `{ content: 'apiContainer_posts.title' }` — and it targets
 * attributes, which is what nearly every binding does. The array is for everything else: a binding onto element
 * state, one with a transformer, one that only applies under a condition.
 */
export type BindingsSpec = Record<string, string> | BindingSpec[];

/** Fields the builder shows but the runtime does not read. */
export interface SpecMeta {
  /**
   * The name this element answers to in the builder's tree.
   *
   * Not `label` at the top level, and not by accident: `label` is a real attribute of a link and of a form control,
   * and an authoring field of the same name would quietly shadow it — the field an author obviously means when
   * they write `label` on a form control is the one the user reads.
   */
  label?: string;
}

export interface ElementSpec {
  type: string;
  /**
   * The one name this element answers to, everywhere: its key in the document, a binding's source
   * (`apiContainer_posts.records`), a step's `on`, an interaction target.
   *
   * Derived as `<type>-<n>` when left out, which is unique but POSITIONAL — adding an element above renumbers
   * every one below it, and each binding that named one then points at a different element without changing.
   * Name the ones something else refers to; a derived name is deliberately not accepted as a binding source.
   */
  id?: string;
  attributes?: Record<string, unknown>;
  /**
   * The source the element's main attribute shows — `content` of a text, a heading, a paragraph or a button; `src`
   * of an image; `href` of a link; `items` of a list: `heading({ from: 'site.data.hero.title' })`. `bind` is for
   * the other attributes.
   */
  from?: string;
  /** How `from` is shown: a name of the space's `formats`, or a template of its own (`'{{ source }} items'`). */
  as?: string;
  /** A list's row, by the component placed once per item with the row bound to its `item` prop. */
  row?: string;
  /**
   * A style variant the element starts in, e.g. a heading's `title`.
   *
   * The element TYPE's vocabulary by default. When the element wears a class that declares a variant of this name and
   * the type declares none, it is that CLASS's variant — `text({ class: avatar, variant: 'violet' })` wears
   * `avatar--violet`. Keyed by the type instead, it named a selector the element does not wear and rendered plain.
   * For a variant that follows the data, bind it with `variantFrom`.
   */
  variant?: string;
  /**
   * A rule set of this element's own. Shorthands are expanded and every property is checked before it is written,
   * so what reaches the document is what the style editor can read back.
   */
  css?: CssSpec;
  /**
   * The name of this element's own selector — the one {@link ElementSpec.css} writes to. Left out, it is derived from
   * where the element sits; given, it is kept exactly, which is how a space read back from the builder keeps the
   * names its style editor, its `customCss` and anything outside the document already know it by.
   */
  selector?: string;
  /**
   * How this element's own selector reacts — `hover`, `focus`, `active` — beside {@link ElementSpec.css}. A state
   * is part of the element's selector, not a second one, so it is refused alongside a shared `class` for the same
   * reason `css` is: the rules belong in the class.
   */
  states?: StatesSpec;
  /**
   * Reuse a selector authored elsewhere in the space instead of minting one. Two elements naming the same class
   * share one rule, which is the difference between a stylesheet and a pile of one-off declarations.
   *
   * Exclusive with {@link ElementSpec.css} and {@link ElementSpec.states}: an element has exactly one base selector,
   * so declaring both is a question with no answer and is refused rather than silently resolved.
   *
   * Either a name from {@link SpaceSpec.classes}, or a `styles()` declaration that brings its own rules along — or a
   * list of them, for an element that wears a shared base and a modifier (`[panelCard, quotaPanel]`). A list may end
   * with rules of the element's own on top of its classes, `[cover, { opacity: '0.25' }]` ({@link ElementClassList}).
   */
  class?: ElementClassList;
  /**
   * A class for one of the element's OTHER style selectors, by selector name — a form control's `input`, `label`
   * and `error`.
   *
   * `css` and `class` above are its `base`, and an element made of parts cannot be dressed through that one alone:
   * a rule meant for the input lands on the wrapper instead, and the input keeps the browser's own look. The value
   * names a class from {@link SpaceSpec.classes} — or carries one, as a `styles()` declaration — or lists several, so
   * one rule serves every control that wants it.
   */
  slots?: Record<string, ClassList>;
  bind?: BindingsSpec;
  /**
   * Show this element only while the value at this source is true. `!source` shows it while the value is false.
   *
   * Visibility is element STATE rather than an attribute, which is the one binding nobody guesses the category of
   * — and getting it wrong writes a `visibility` attribute no element reads, so the element stays visible and
   * nothing reports anything. As a field it cannot be got wrong, and it leaves {@link ElementSpec.bind} free to
   * stay in its short form: a condition is not an attribute, and pushing one into the list turned every binding
   * beside it into the long one.
   *
   * One field with a `!` rather than a `visible`/`hidden` pair, because `hidden` is a real HTML attribute — and in
   * this surface the attribute keeps a name it shares with anything else.
   *
   * `false` starts it hidden with no condition at all: a panel that a flow reveals (`toggleState`, `setState`)
   * rather than one the data does.
   *
   * `{ source, template }` is a condition the value does not answer on its own — the template's value is read as a yes
   * or a no (`false`, `0`, empty, an empty list or nothing is a no)
   * (`"{{ source == '' or source == list_games.item.genre }}"`). Like every condition, it starts hidden.
   */
  visible?: string | false | VisibleCondition;
  /** One flow per entry. Steps are chained in order. */
  flows?: StepSpec[][];
  runtime?: ElementRuntime;
  /**
   * With `runtime: 'server'`: the page is sent without this element's data, which the browser asks for once the page is
   * up — for what is slow and supplemental (a count read from another site, a report). Never for what the page's head,
   * its status or a search engine reads.
   */
  defer?: boolean;
  /** When this element's contents mount relative to its visibility. Left out, the element type decides. */
  loadStrategy?: ElementLoadStrategy;
  /**
   * The `id` this element carries in the DOM, so `/page#anchor` lands on it — `link({ href: 'home', hash: 'plans' })`.
   * Lowercase letters, digits and `-`; one per page, layouts included; not inside a list row or a component, which
   * would repeat it.
   */
  anchor?: string;
  /**
   * How it arrives and whether it keeps moving — `{ enter: 'fade-up', on: 'view' }`, `{ loop: 'float' }`,
   * `{ enter: 'scale', stagger: 60 }` for children that arrive one after another. Played by the SDK's stylesheet,
   * opacity and transforms only, and stilled for a visitor who asked for less motion. See motion.md.
   */
  motion?: ElementMotion;
  /**
   * The feature flag this exists under: `'newCheckout'` exists only while the flag is on, `'!newCheckout'` only while
   * it is off — the old version, kept until the new one ships. Not a visibility: gated off, it is not rendered at all,
   * on the server or in the browser. The flag is one {@link SpaceSpec.flags} declares.
   */
  flag?: string;
  /**
   * Suggestions this element is not offered, because it is written this way on purpose — `quiet: ['repeated-shape']`
   * on the root a helper writes three menus from, each reading its own data. A suggestion about several elements is
   * quiet when any of them says so. Only suggestions: a problem is never quieted.
   */
  quiet?: SuggestionCode[];
  children?: ElementSpec[];
  meta?: SpecMeta;
}

/**
 * A folder of pages, which is a ROUTING decision and not a filing one.
 *
 * A folder's slug prefixes the path of every page in it — a page called `getting-started` inside a folder called
 * `docs` answers at `/docs/getting-started` — and folders nest, so the prefix is the chain of slugs from the root.
 * The builder also draws them as the tree in its page list, but that is the smaller half: without folders a space
 * authored in code cannot produce a nested URL at all.
 */
export interface PageFolderSpec {
  /** The name a page refers to it by, and its id in the document. */
  id: string;
  /** What the builder's page tree shows. Defaults to the id. */
  name?: string;
  /** The path segment this folder contributes. Defaults to the id. */
  slug?: string;
  /** The folder this one sits inside, by id. */
  parent?: string;
  /**
   * Whom its pages are served to, in a space that serves tenants (`settings.tenants`): `'required'`, a tenant's
   * site — under every tenant's address; `'none'`, the space's own. Said here, it is said of every page in it and in
   * the folders inside it; left out, its pages say it themselves. A folder with no `slug` only groups its pages.
   */
  tenant?: PageTenant;
}

/**
 * How a page is listed in the space's navigation, said by the page itself: `navOf(pages)` reads it into the links a
 * layout draws, so a new page joins the menu without the layout or the entry being edited. Authoring only — never
 * written into the document, where the layout's links are what is kept.
 */
export interface PageNav {
  label: string;
  /** Where it goes among the others, lowest first; those without one after them, by label. */
  order?: number;
}

/** One JSON-LD object: `{ '@context': 'https://schema.org', '@type': 'SportsEvent', … }`. */
export type StructuredData = Record<string, unknown>;

export interface PageSpec {
  name: string;
  /** As {@link ElementSpec.id} — a page is an element, and its flows are targeted the same way. */
  id?: string;
  /**
   * What the page is — left out, `'page'`: a page at an address of its own, its `slug`. `'notFound'` is the page of
   * every address no other page answers in its place (the space, or its `folder`), sent with status 404 — one per
   * place. `'maintenance'` is the page visitors are drawn at every address while the space is under maintenance, sent
   * with status 503, and at none while it is open — one per space, and it runs nothing of the space while shown.
   * `'unavailable'` is the page drawn in the place of the page asked when the space cannot be served as it should — in
   * the cases `unavailableWhen` says — sent with status 503, at the address asked: one per space; it reads why in
   * `{{ unavailable.reason }}`. None has an address of its own: no `slug`, no `nav`, never the home.
   */
  type?: PageType;
  /**
   * When the unavailable page (`type: 'unavailable'`) is drawn — every case when left out: `'serverDown'` (the browser
   * cannot reach the server: it draws the copy it keeps), `'platformDown'` (the server cannot read the space),
   * `'providerFailed'` and `'providerSlow'` (a provider marked `essential` failed, or was too slow). Only that page's.
   */
  unavailableWhen?: UnavailableScenario[];
  /** Route, without a leading slash. Empty is the home page. A page's, never a `notFound`, `maintenance` or `unavailable` one's. */
  slug?: string;
  isDefault?: boolean;
  /**
   * The page's title and description in the head, for search engines and link previews. Either may be a template over
   * the page's server providers (`runtime: 'server'`, its layouts' too) and `navigation` — `'{{ apiContainer_post.title
   * }} — Blog'` — which the server evaluates as it writes the head.
   */
  seoTitle?: string;
  seoDescription?: string;
  /**
   * Whether search engines index this page and follow its links — `'noindex'`, `'noindex, nofollow'` — written into the
   * head as `<meta name="robots">`. Left out, they index it, as any page.
   */
  robots?: string;
  /**
   * What this page is about in schema.org's words, as JSON-LD — an event, an organization, a person — written into the
   * head as `<script type="application/ld+json">`, which a search engine reads for its rich results. One object or
   * several, each with `'@context'` and `'@type'`.
   */
  structuredData?: StructuredData | StructuredData[];
  /**
   * The picture a link to this page shows where it is pasted — a chat's preview card, a post (`og:image`): a file of
   * the site (`'/og/home.png'`, in `public/`) or an address, about 1200×630. A template over the page's server providers
   * too — `'{{ apiContainer_room.cover }}'` — as `seoTitle` is. Left out, the space's `settings.shareImage`.
   */
  seoImage?: string;
  /** What that picture shows, for whoever cannot see it (`og:image:alt`). */
  seoImageAlt?: string;
  /** What the page is, in Open Graph's words (`og:type`): `'website'` when left out, `'article'`, `'music.playlist'`… */
  seoType?: OgType;
  /**
   * One expression over the same answers that says this address shows nothing — a record that is not there: the page is
   * sent with status 404, rendered as written. For a record read by a provider the page shares with others, in its
   * layout, whose own `notFound` cannot say it for one page: `'{{ not (apiContainer_feed.topics|find('slug',
   * navigation.routeParams.slug)) }}'`.
   */
  notFound?: string;
  /**
   * How the document moves while this page is on it. Left out, it scrolls as any page does. `'noBounce'` keeps the
   * scroll and takes away what a finger pulls past either end — iOS's rubber band, pull-to-refresh. `'locked'` holds it
   * still: a screen that fills the window — a dashboard, a board — where only the panels that scroll on their own
   * (`overflow: 'auto'`) move, and a finger dragged anywhere else no longer pulls the whole page. Never written onto a
   * document the space is embedded in.
   */
  documentScroll?: DocumentScroll;
  /**
   * Who this page is FOR, and the trap is that omitting it is not the same as `public`.
   *
   * A page with no `accessLevel` is authored for everybody and matches in both states. `public` means *signed-out
   * visitors only* — it is one half of the pair that lets a space put a sign-in page and the page behind it on the
   * same path — so a lone `public` page vanishes from the route table the moment anyone has a session, and the
   * space answers 403 to its own owner. Left undefined unless the author means it.
   */
  accessLevel?: 'public' | 'authenticated';
  /**
   * The permissions a visitor must hold, all of them, to see this page — for a platform space the account's, for any
   * other the visitor roles the space declares and gives them. Kept by the server: a visitor without them is answered
   * 401 or 403 and the page's refusal, and its content is never sent to them. Signed out, they are sent to
   * `unauthorizedRedirect` when the page names one (a sign-in).
   */
  access?: { permissions: string[] };
  /**
   * What a visitor this page is not for is answered — by `accessLevel` or `access` — when it is not sent elsewhere
   * (`unauthorizedRedirect`). Unsaid, its refusal: 401 or 403 and `settings.withheldPage`. `'notFound'` answers as if
   * it did not exist — the space's 404 — and sends nothing of it, not its name nor its path: a back-office, whose
   * refusal would tell whoever probes the path that something is there. The builder's "What everyone else sees".
   */
  whenRefused?: 'refusal' | 'notFound';
  /**
   * Where this page is served, in a space that serves tenants (`settings.tenants`): `'required'`, only under a
   * tenant's address — what a tenant works in (its dashboard); `'none'`, only at the space's own address — what
   * the product says of itself (its sign-up, its own people's back-office). Left out, at both: a page that reads
   * `tenant.*` and says something for each. Asked for where it is not served, it answers the space's 404.
   */
  tenant?: PageTenant;
  /**
   * Where a visitor this page is not for is sent — a page's id or slug (`login`; `''` is the home page), its path, or a
   * full URL for somewhere off this space. Resolved to the page's id, and refused when it names no page.
   *
   * Without it they are answered 403, which is correct and rarely what a site wants: somebody who followed a link
   * to a members page should land on the sign-in, not on a refusal. One field rather than the router's two,
   * because naming the destination and asking to be redirected are one decision.
   */
  unauthorizedRedirect?: string;
  /**
   * The folder this page sits in, by the id declared in {@link SpaceSpec.pageFolders}.
   *
   * It changes where the page ANSWERS, not just where it is filed: the folder's slug (and its parents') prefixes
   * the route. A page naming a folder the space does not declare is refused.
   */
  folder?: string;
  /** The shared layout this page renders inside. See {@link LayoutRef}. */
  layout?: LayoutRef;
  css?: CssSpec;
  /** As {@link ElementSpec.selector}. */
  selector?: string;
  /** As {@link ElementSpec.class} — a shared class instead of a selector of this page's own. */
  class?: ClassList;
  flows?: StepSpec[][];
  /** As {@link ElementSpec.flag}: a page whose flag says no is not found. */
  flag?: string;
  /** How the space's navigation lists it: see {@link PageNav}. */
  nav?: PageNav;
  /**
   * Suggestions this page is not offered, because it is written this way on purpose — `quiet: ['heavy-page']` on an
   * app's page that is heavy for how many elements it has, not for a shape written again. Only suggestions: a problem
   * is never quieted. Say why beside it.
   */
  quiet?: SuggestionCode[];
  body: ElementSpec[];
}

/**
 * Which layout a page — or another layout — renders inside, and where in it.
 *
 * Both halves, always: the layout is the shell (the header, the sidebar), and `slot` is the element inside that
 * shell the page's body is rendered into. A layout named without a slot has nowhere to put the page, which is why
 * they are one field rather than two.
 */
export interface LayoutRef {
  /** The id of a layout declared in {@link SpaceSpec.layouts}. */
  id: string;
  /** The id of an element inside that layout, where the body goes. */
  slot: string;
}

/**
 * A shell several pages share — a root of its own, never inside a page and never one of them.
 *
 * It is written once and every page that names it renders inside it, so the header and the sidebar are the same
 * nodes on every page rather than a copy per page that drifts. A layout may itself sit inside another one, and the
 * page resolves the chain from the outside in.
 */
export interface LayoutSpec {
  /** The name a page's {@link LayoutRef} uses. */
  id: string;
  /** What the builder's tree shows. */
  label?: string;
  /** The page folder the builder files it under. It does not route anything: a layout has no URL of its own. */
  folder?: string;
  /**
   * Which site of a space that serves tenants it is the shell of: `'none'` the space's own, `'required'` a
   * tenant's — its folder's word when its folder says one. Left out, both: what a page both sites share renders in.
   * A page of one site renders only in a layout of that site or of both (`page-layout-other-site`).
   */
  tenant?: PageTenant;
  /** The layout this one renders inside, for a shell within a shell. */
  layout?: LayoutRef;
  attributes?: Record<string, unknown>;
  css?: CssSpec;
  states?: StatesSpec;
  /** As {@link ElementSpec.selector}. */
  selector?: string;
  class?: ClassList;
  bind?: BindingsSpec;
  flows?: StepSpec[][];
  body: ElementSpec[];
}

/**
 * A reusable subtree of the space: written once, placed anywhere with {@link component}, and published, versioned and
 * copied with the space because it is part of it.
 *
 * It is CLOSED. Inside, a binding or a template reads `props` — what each instance hands in, declared here — and the
 * globals, never the page an instance sits on: a component that read its surroundings would render differently
 * wherever it was placed, and could not be checked until it was. What it needs from there comes in as a prop.
 *
 * ```ts
 * components: [{
 *   id: 'product-card',
 *   props: { title: { type: 'text', description: 'The heading', required: true } },
 *   slots: ['product-card-actions'],
 *   root: container({ id: 'product-card-root', children: [
 *     heading({ id: 'product-card-title', bind: { content: 'props.title' } }),
 *     container({ id: 'product-card-actions' })
 *   ] })
 * }]
 * ```
 */
export interface ComponentSpec {
  /** The name an instance places it by. */
  id: string;
  /** What the builder shows. Defaults to the id. */
  label?: string;
  /** The page folder the builder files it under. It routes nothing: a component has no URL of its own. */
  folder?: string;
  /**
   * What an instance hands in, each as an attribute of the instance and read inside as `{{ props.<name> }}`. Declared
   * as a step's params are — a type, what it is for, a default, whether it is required — and checked the same way.
   */
  props?: Record<string, ComponentProp>;
  /** Elements of the tree an instance fills with its children, each child naming the one it goes in. */
  slots?: string[];
  /** The tree. Its root is what an instance renders, and ids inside it are names the whole space shares. */
  root: ElementSpec;
}

/**
 * Per element *type* defaults — what `.plitzi__heading` resolves to before any class applies.
 *
 * `slots` dresses the type's OTHER selectors — a modal's `rootContainer`, a form control's `input` — for every
 * element of the type at once.
 */
export interface ElementStyleSpec {
  base?: CssSpec;
  states?: StatesSpec;
  variants?: Record<string, CssSpec | VariantSpec>;
  ancestors?: Record<string, AncestorSpec>;
  pseudos?: PseudosSpec;
  conditions?: Record<string, ConditionSpec>;
  slots?: Record<string, StyleSpec>;
}

export interface SpaceSpec {
  name: string;
  permanentUrl: string;
  /** CSS custom properties, by category. `color` is the usual one. */
  variables?: Partial<StyleVariables>;
  /**
   * Named classes an element can reach with `class`, so a rule is written once.
   *
   * A space-wide stylesheet, and the right place for the rules that describe the space rather than one section of
   * it. `styles()` is the same thing declared next to what it dresses; both end up here.
   *
   * In ORDER: the stylesheet lists these first, in the order written, and then the `styles()` declarations the tree
   * names that are not here. Order decides which of two classes wins where one element wears both and they set the
   * same property — `class: [shareFill, fillDanger]` — so a declaration can be named here too, by its variable, to
   * put it in its place: `{ 'an-share-fill': shareFill, 'an-fill-danger': fillDanger }`.
   */
  classes?: Record<string, StyleSpec | StyleDeclaration>;
  elements?: Record<string, ElementStyleSpec>;
  schemaVariables?: SchemaVariable[];
  customCss?: string;
  /**
   * The space's own `@keyframes`, by name — what a class plays with `animation-name`:
   * `{ 'caret-blink': { '0%, 100%': { opacity: 1 }, '50%': { opacity: 0 } } }`. For how an element arrives or the loop it
   * keeps, declared `motion` says it better; these are for the rest (a caret, a drifting gradient, a panel sliding in).
   * Written at the top of `customCss`, where the style editor reads them back.
   */
  keyframes?: KeyframesSpec;
  /**
   * How the notifications an `addNotification` step shows look: `{ background: 'var(--card)', text: 'var(--foreground)',
   * success: 'var(--accent)', radius: '12px' }`. They follow the light/dark theme and the page's font already.
   */
  notifications?: NotificationsSpec;
  /**
   * Values computed once and read everywhere as `{{ computed.<name> }}` — an expression a dozen bindings would
   * otherwise each repeat:
   *
   * ```ts
   * computed: {
   *   xp: '{{ (state.favourites|length) * 10 + (state.runs ?? 0) * 5 }}',
   *   level: '{{ computed.xp // 100 + 1 }}'
   * }
   * ```
   *
   * Each is a template over the globals (`state`, `auth`, `navigation`, `variables`, `theme`, `host`) and the values
   * declared ABOVE it. One `{{ expression }}` gives its value (a number, a list, a flag); anything else gives text. An
   * element's source (a list row, a provider) is not readable here: bind that on the element.
   */
  computed?: Record<string, string>;
  /**
   * The space's own tests, kept in its document: `unit` — an element resolved for a state, no browser — and
   * `e2e` — a visitor's steps on a page. Written with `unit.test(…)` and `e2e.test(…)`; run by `plitzi test`, and a
   * snapshot and a publish wait for them.
   */
  tests?: SpaceTests;
  /**
   * Templates by name, for what an element shows of its data: `formats: { price: "{{ source|currency('USD') }}" }`
   * once, then `text({ from: 'products.item.price', as: 'price' })` anywhere. `source` is the value `from` reads.
   */
  formats?: Record<string, string>;
  /**
   * The space's feature flags, by the name each is read by — `{{ flags.newCheckout }}` in a binding or a `when`, and
   * what an element's or a page's `flag` names:
   *
   * ```ts
   * flags: {
   *   newCheckout: {
   *     description: 'The one-step checkout',
   *     value: false,
   *     rules: [
   *       { when: { combinator: 'and', rules: [{ field: 'environment', operator: '=', value: 'staging' }] }, value: true },
   *       { when: { combinator: 'and', rules: [{ field: 'user.roles', operator: 'contains', value: 'beta' }] }, value: true }
   *     ]
   *   }
   * }
   * ```
   *
   * `value` is the answer when no rule matches; the first rule that matches decides otherwise. A rule sees
   * `environment`, `hostname`, `routeParams.*`, `queryParams.*` and the visitor (`user.authenticated`, `user.email`,
   * `user.username`, `user.roles`). Kept apart from the space's snapshots — one set per environment, turned without a
   * new snapshot — and served with Plitzi down from a self-hosted server's cache. The server rendering it, the SDK
   * embedding it and a tester with the dev tools may each override the answer — only for flags declared here. See `docs/en/feature-flags.md`.
   */
  flags?: Schema['flags'];
  /**
   * The realtime channels the space offers, by topic pattern — what a `channel` element's `topic` must match:
   *
   * ```ts
   * channels: {
   *   'board:{id}': { access: { mode: 'public' }, presence: true },
   *   'scores:{id}': { access: { mode: 'session' }, publish: 'server' }
   * }
   * ```
   *
   * `{id}` is the part a page fills in (`board:{{ id }}`); each board is its own topic. `publish: 'server'` is a
   * channel only a flow's `realtime.publish` sends on. See `docs/en/realtime.md`.
   */
  channels?: ChannelDeclarations;
  /**
   * Where the addresses no page answers any more go on to, so a link kept anywhere still opens what it was to:
   *
   * ```ts
   * redirects: [
   *   { from: '/pricing', to: 'plans' },
   *   { from: '/blog/{{slug}}', to: '/articles/{{slug}}', status: 301 },
   *   { from: '/old/*', to: 'https://old.example.com/{{*}}' }
   * ]
   * ```
   *
   * `to` is a page's id or slug — the redirect follows it when it moves again —, an address of the site, or a full URL.
   * 302 unless it says 301, for good. A page always wins over a redirect from its address. Changing a page's `slug` in
   * code leaves none behind: write it here.
   */
  redirects?: SpaceRedirect[];
  /**
   * Everything else the schema's settings carry — where sign-in posts to, which cookie hints at a session, how
   * state is kept. `customCss` above is the one field of that same object every space sets, and it stays named on
   * its own for that reason; these are the rest, spread over it.
   */
  // The settings written at the top of the space (`computed`, `channels`, `redirects`) are left out of these: typed here, they
  // compiled and were refused by author (`setting-misplaced`) — a run's dev-2, from a brief that said settings.channels.
  settings?: Partial<Omit<Schema['settings'], 'customCss' | 'computed' | 'channels' | 'redirects'>>;
  /**
   * Server-resolved data for this space's `runtime: 'server'` elements: on unless a space turns it off. Left out,
   * authoring writes `{ enabled: true }` for a space that has a server element; `{ enabled: false }` with one is warned
   * (`server-data-without-rsc`).
   */
  rsc?: Schema['rsc'];
  mode?: Style['mode'];
  theme?: Style['theme'];
  /**
   * The web fonts this space loads — Google, hosted or remote faces, or a system stack.
   *
   * A `font-family` naming a face nobody declares here renders in the fallback, and silently: the renderer loads
   * exactly this list (the page server writes its `<link>`s and `@font-face` rules into the document) and nothing
   * else ever fetches a face.
   */
  fonts?: SpaceFont[];
  /** Route prefixes a page can sit under. See {@link PageFolderSpec}. */
  pageFolders?: PageFolderSpec[];
  /** Shells pages render inside. See {@link LayoutSpec}. */
  layouts?: LayoutSpec[];
  /** Reusable subtrees, placed with {@link component}. See {@link ComponentSpec}. */
  components?: ComponentSpec[];
  pages: PageSpec[];
}

/**
 * What a step is allowed to name, supplied by whoever owns the vocabulary.
 *
 * A step is two strings the document cannot check about itself: an `action` and the module it runs on. The runtime
 * resolves one as `callbacksAvailables[<on>][<action>]`, so a pair that names nothing is a control that does
 * nothing at all, with no error anywhere — the single quietest failure this surface has.
 *
 * It arrives as an option rather than as an import because the catalogs live in `@plitzi/sdk-interactions`, which
 * already depends on this package. `@plitzi/sdk-authoring` holds both and passes the real one, so an author who
 * imports from there gets the checks without asking. Authoring straight from this package skips them, which is what
 * makes the fragment usable on documents whose vocabulary nobody here knows.
 */
export interface StepVocabulary {
  /**
   * Global callbacks by action name, each naming the module id it is registered on, the params it takes and, when it
   * says, the keys it puts in the flow scope (`preview`) — what a later step's `when` can ask it about.
   */
  globalCallbacks: Record<
    string,
    { source: string; strictParams?: boolean; params?: ParamSpec; preview?: InteractionCallbackPreviews }
  >;
  /** Utility actions, their params and what they put in the flow scope. A utility runs on no module at all. */
  utilities: Record<string, { strictParams?: boolean; params?: ParamSpec; preview?: InteractionCallbackPreviews }>;
  /**
   * Element type → every trigger it fires, the ones all elements share included. A type that is not listed is a
   * plugin's, whose triggers nobody here can know, and its flows are left alone.
   */
  triggers?: Record<string, readonly string[]>;
  /** Trigger → what it hands the steps after it, read under its step's name (`{{ sent.values.email }}`). */
  triggerReads?: Record<string, readonly string[]>;
  /** Element type → every element callback it answers to, the shared `setState`/`toggleState` included. */
  callbacks?: Record<string, readonly string[]>;
  /**
   * The callbacks every element answers to, and the params each takes. A type's own callbacks (`openModal`) describe
   * their params for the builder's controls, whose options only a mounted element knows, so only these are held to
   * their params.
   */
  sharedCallbacks?: Record<string, { strictParams?: boolean; params?: ParamSpec }>;
}

/**
 * Which element types publish a data source, and under what name.
 *
 * Supplied for the same reason {@link StepVocabulary} is: the answer belongs to the elements, and this package is
 * the one they depend on. Without it a binding source is written as declared and only its structure is checked.
 */
export type SourceTypes = Record<string, string>;

/**
 * One refusal a document is allowed to carry, named exactly: which check, on which element, and why.
 *
 * Narrow on purpose — a code alone would let a second, accidental instance through beside the intended one. It is
 * never silent either: the refusal comes back in `warnings` with the reason in front, and an entry that matches nothing
 * is itself refused, so it cannot outlive the break it was written for.
 */
export interface AllowedBreak {
  /** The validator code, as a refusal prints it in brackets — `template-unknown-name`. */
  code: string;
  /** The id of the element that breaks it. */
  element: string;
  /** Why this is on purpose. Printed with the warning, for whoever reads it next. */
  why: string;
}

/**
 * What `authorSpace` reads from a plugin's declaration. Structural, so a `PluginDeclaration`, an element's own
 * declaration and a manifest's `pluginSchema` entry (with its `type`) all fit.
 */
export interface PluginDeclarationData {
  type: string;
  /** The source name it publishes under, when it publishes one. */
  sourceType?: string;
  /** Behaviour rather than content: it draws nothing on a page, so no check waits for it on screen. */
  drawsNothing?: boolean;
  /**
   * It shows only some of its children, chosen as it runs: no check waits for any of them on screen, and the ones it
   * draws are checked like the rest of the page.
   */
  choosesChildren?: boolean;
  /** The events it fires beyond the ones every element does, by action. */
  triggers?: Readonly<Record<string, { action: string }>>;
  /** The actions it answers to beyond `setState` and `toggleState`, by action. */
  callbacks?: Readonly<Record<string, { action: string }>>;
  content?: {
    /** Its starting attributes: what it reads, and what a factory merges under the author's own. */
    attributes?: Readonly<Record<string, unknown>>;
    definition?: {
      /** Its name in the builder. */
      label?: string;
      /** Present when it holds children. */
      items?: readonly unknown[];
      styleSelectors?: Readonly<Record<string, unknown>>;
    };
    /** The attributes a data source may be pointed at — read as attributes too, since a binding writes them. */
    defaultStyle?: { bindingsAllowed?: { attributes?: readonly { path: string }[] } };
  };
}

export interface AuthorSpaceOptions {
  /**
   * Classes the space this is written into declares already — a snippet put into a page of it: named by its elements
   * without being declared here, and never written, so the space's own stay as they are.
   */
  declaredClasses?: readonly string[];
  /**
   * The pages a page id may name — a link's or a navigation's — when they are not the document's own: those of the space
   * a snippet goes into. A snippet is authored in a space of its own whose one page is scaffolding, so without them its
   * page ids are held against nothing, as a document with no pages is.
   */
  declaredPages?: readonly string[];
  /**
   * What is authored is a part of a space, which is read whole with it in place: held here to what it is written with —
   * its fields, its attributes, its CSS — and nothing it names is refused or warned of. A flag, a channel, a provider
   * around it, an element a step runs against are the space's, and only that reading knows them.
   */
  readInPlace?: boolean;
  /**
   * The elements of that space that publish data, each id with the source it publishes under (`{ room: 'channel' }`): a
   * binding of what is authored may name them, as it names its own.
   */
  declaredSources?: Readonly<Record<string, string>>;
  /**
   * The step vocabulary to hold this space's flows to. Left out, flows are written as declared and only their
   * structure is checked.
   */
  vocabulary?: StepVocabulary;
  /**
   * Element type → the source name it publishes under. Left out, a binding must name the source in full and a
   * prefix that does not match the element it names goes unnoticed.
   */
  sourceTypes?: SourceTypes;
  /**
   * Element type → its other style selectors (a modal's `rootContainer`). Every element carries a class for each, so a
   * per-type `slots` style reaches all of them; left out, only the slots an element styles itself are addressable.
   */
  slotNames?: Record<string, readonly string[]>;
  /** Element type → the type it only works inside. Left out, a sub-element is placed wherever it is written. */
  ancestorTypes?: Record<string, string>;
  /** Element type → the parts it renders through, each a child it needs. Left out, a compound type is never checked. */
  partTypes?: Record<string, readonly string[]>;
  /**
   * Element type → the attributes its component reads, `null` for one that reads any. Left out, an attribute
   * nothing reads is written without a word.
   */
  attributeNames?: Readonly<Record<string, readonly string[] | null>>;
  /** What the builder calls an element of each type nobody named. Left out, one is called by its type. */
  typeLabels?: Readonly<Record<string, string>>;
  /** The types that hold no children. Left out, children written into one are dropped at render time unreported. */
  leafTypes?: readonly string[];
  /**
   * The types that draw nothing on a page (a plugin's `drawsNothing`), under the name a space uses them by — their own
   * type or `custom:<renderType>`. Their handles are `boxless`, so a page check does not wait for them on screen.
   */
  drawsNothingTypes?: readonly string[];
  /**
   * The types that show only some of their children, chosen as they run (a plugin's `choosesChildren`), under the name
   * a space uses them by. Everything inside them is `conditional`, so a page check owes none of it on screen — until it
   * is drawn: then its handle's `shownWith` makes it owed like the rest of the page.
   */
  choosesChildrenTypes?: readonly string[];
  /**
   * Plugin type → the attributes it declares under a name authoring keeps for the element itself (`variant`, `class`,
   * `id`…): a factory reads those as the element's, so the plugin is never handed them. Derived from `plugins`.
   */
  reservedPluginAttributes?: Readonly<Record<string, readonly string[]>>;
  /**
   * Element type → the attributes it starts with. What tells a default `content` rendered beside children apart from
   * one the author wrote, and an attribute that holds a list from one that holds text.
   */
  defaultAttributes?: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  /** Element type → attribute → the values it takes. Left out, `subType: 'h7'` is written as given. */
  attributeValues?: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>>;
  /**
   * Element types a plugin of this project registers — its own components, authored with `defineElement` or
   * `elementsFromManifest`. Any other type that is not built in is reported as `unknown-element-type`, because a typo
   * (`contaner`) and a plugin nobody registered render the same: nothing.
   */
  pluginTypes?: readonly string[];
  /**
   * The plugins this project ships, as their declarations — the `declaration.ts` beside each component, or the
   * `pluginSchema` of a published manifest.
   *
   * More than `pluginTypes`: a declared plugin is held to what it declares, like a built-in element. A flow that
   * starts on a trigger it never fires, a step sent to a callback it does not answer, an attribute it does not read
   * and a binding onto one are all reported — with only a type name, every one of them is written and silently does
   * nothing.
   */
  plugins?: readonly PluginDeclarationData[];
  /**
   * The CSS the space's pages load besides its own — its plugins' stylesheets. Read for the tokens they use: one only a
   * plugin reads (`var(--glass)` in its `.css`) is not said to be unused, which would have its colour deleted.
   */
  stylesheets?: readonly string[];
  /**
   * What this document breaks ON PURPOSE — a fixture for how the runtime copes with something no author would write,
   * like a provider whose URL names a route param no page has. See {@link AllowedBreak}.
   */
  allow?: readonly AllowedBreak[];
  /** The binding transformers and their params. Left out, a transformer nothing implements is written as given. */
  transformers?: Readonly<Record<string, { strictParams?: boolean; params?: ParamSpec }>>;
  /**
   * What a provider's `query` answers, when the author can read it — a JSON file the project serves; `publicData` from
   * `@plitzi/sdk-authoring/node` reads them from `public/`. Every binding onto that provider is held to the answer: a
   * path it does not have is warned (`path-not-in-data`), with the keys it does. `undefined` for a query it cannot
   * answer, which is left unchecked.
   */
  data?: (query: string) => unknown;
  /**
   * The project's own data, which only the server reads (`dataDir`): what a provider's `/data/<file>` query answers —
   * `projectData` from `@plitzi/sdk-authoring/node` reads them from `src/data/`. Bindings onto it are held to the answer
   * as with `data`, and a provider asking for `/data/…` from the browser is refused (`server-data-in-browser`): no
   * browser is answered.
   */
  serverData?: (query: string) => unknown;
  /**
   * Whether the site serves a file at one of its own addresses (`/assets/logo.png`); `publicFiles` from
   * `@plitzi/sdk-authoring/node` looks in `public/`. A picture, a video or a JSON file the space names and the site does
   * not have is warned (`site-file-missing`). `undefined` for an address it cannot tell of, which is left unchecked.
   */
  siteFile?: (address: string) => boolean | undefined;
  /**
   * The fields each connector of the space sends of its records (`fields` of its manifest), by the connector's id: a
   * read of a record's value is held to them, and says the ones there are. One left out sends every field, and its
   * reads are held to nothing (`connectorFieldsOf`).
   */
  connectorFields?: Readonly<Record<string, readonly string[]>>;
}

export interface AuthoredSpace {
  schema: Schema;
  style: Style;
  /**
   * What an end-to-end suite addresses this space by — every page and element, under the id it was actually given.
   *
   * Returned rather than looked up from the document afterwards, because a spec that leaves an id out is given a
   * derived one, and only the author knows what it minted. See `./handles`.
   */
  handles: SpaceHandles;
  /**
   * What the document validator had to say that was not fatal — a page with no default, a variable nothing reads.
   * Returned rather than printed: a seed may log them, a test may assert on them, and a build may treat them as
   * errors of its own.
   */
  warnings: SchemaValidationError[];
  /**
   * A shorter way to the same page — a layout for a header on every page, a component for cards written ten times, an
   * element's own `content` — ranked by the elements each would save. Not a problem: nothing here is wrong. See
   * `suggestSpace`.
   */
  suggestions: Suggestion[];
}

/**
 * What a snippet author declares: a name, a description and a subtree.
 *
 * The style half is declared exactly as a space declares it — the classes the subtree names, the element defaults
 * it relies on, the variables its rules read — because that is precisely what has to TRAVEL with it. A snippet
 * that names a class the space it lands in happens not to declare renders unstyled, so anything the subtree reads
 * is carried in the manifest rather than assumed.
 */
export interface SnippetSpec {
  name: string;
  description: string;
  /**
   * What this snippet's ids are derived from, as `permanentUrl` is for a space. Defaults to a slug of the name.
   *
   * Ids are re-generated when the snippet is dropped into a space, so this decides nothing at run time — it
   * decides only that authoring the same snippet twice writes the same file.
   */
  key?: string;
  variables?: Partial<StyleVariables>;
  /** As {@link SpaceSpec.classes}. Every class the subtree names has to be declared here, or it does not travel. */
  classes?: Record<string, StyleSpec | StyleDeclaration>;
  elements?: Record<string, ElementStyleSpec>;
  schemaVariables?: SchemaVariable[];
  mode?: Style['mode'];
  theme?: Style['theme'];
  /** The subtree, and its root is the element a builder instantiates. */
  root: ElementSpec;
}

export interface AuthoredSnippet {
  /** The manifest as it is published: `JSON.stringify` it and host it. */
  snippet: Snippet;
  /**
   * What the validators had to say that was not fatal — a class the snippet names but does not carry, a step
   * naming an action no built-in source declares. Beside the manifest rather than inside it: what ships is a
   * document a builder fetches, and it carries nothing that is not part of the snippet.
   */
  warnings: SchemaValidationError[];
}
