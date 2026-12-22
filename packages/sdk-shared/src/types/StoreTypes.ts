import type { ActionField, ActionRunStep } from './ActionTypes';
import type { SubscriptionCollaborator, SubscriptionCollaboratorPointer } from './BuilderTypes';
import type { DocumentHeadDefaults, Environment, RenderMode } from './CommonTypes';
import type { Source } from './DataSourceTypes';
import type { QueryParams, RouteParams } from './NavigationTypes';
import type { RealtimeTransport } from './RealtimeTypes';
import type { Schema, Element } from './SchemaTypes';
import type { SpaceConnector } from './SpaceTypes';
import type { DisplayMode, Style, StylePseudo, StyleState } from './StyleTypes';
import type { SignedInTestAccount } from './TestTypes';
import type { ColorScheme, Theme } from './ThemeTypes';
import type { VisitorFacts } from '../audiences/audiences';
import type { ConsentDecision, ConsentSource } from '../consent/consent';
import type { ExperimentAssignments } from '../experiments/experiments';
import type { FlagOverrides, FlagResolution } from '../flags/resolveFlags';
import type { RolloutBuckets } from '../flags/rollout';
import type { SectionScroll } from '../helpers/scroll';
import type { UnavailableFacts } from '../navigation/pageTypes';

/** Where a site's badge leads: who made it, and where to report one that abuses its address — the deployment's own. */
/**
 * The address the builder tries a page on (`urlTest`): its route and query params, its host, and — in a space that
 * serves tenants — the tenant it is drawn for, as one of its addresses would name it.
 */
export type UrlTest = {
  routeParams: RouteParams;
  queryParams: QueryParams;
  hostname: string;
  /** A tenant of the draft's, its brand as stored: the canvas reads it as `tenant.*`, its tokens over the space's. */
  tenant?: { id: string; slug: string; name: string; brand: Record<string, unknown>; plan?: string | null };
};

export type BadgeLinks = { madeWith: string; report: string };

// Real VALUES of the global data sources, published at runtime and read by element bindings. Grouped under
// `runtime.sources` so all source data lives together, separate from the document state (schema/style)
// and from the top-level `sources` registry (which only holds authoring definitions). See RFC §4 A.2.
export type RuntimeSourceValues = {
  variables?: Record<string, unknown>;
  navigation?: { routeParams: Record<string, unknown>; queryParams: Record<string, unknown> };
  auth?: Record<string, unknown>;
  // The user/runtime application state, mirrored from `runtime.state` so element bindings can read it as `state.*`.
  state?: Record<string, unknown>;
  // Whatever the application EMBEDDING this space handed it, mirrored from `runtime.host`. Empty for a space that
  // is the page: nobody is embedding it, so nobody has anything to hand it.
  host?: Record<string, unknown>;
  // The space's theme, published by `GlobalSources` from the theme store. `resolved` is always a colour, `mode` is what
  // was chosen, `system` included — so `{{ theme.resolved }}` is the one a URL or a `when` rule wants.
  theme?: { mode: Theme; resolved: ColorScheme };
  // The page's clock, minute by minute (`usePageClock`): the start of the minute, and its day in UTC.
  time?: { now: number; today: string };
  // What the visitor allowed of the site's cookies, as `consentSource` shapes it — what `{{ consent.analytics }}` reads.
  consent?: ConsentSource;
  // The space's feature flags as they resolved for this render, by name — what `{{ flags.<name> }}` reads.
  flags?: Record<string, boolean>;
  // The variant each of the space's A/B tests shows this visitor, by experiment — what `{{ experiments.<name> }}` reads.
  experiments?: ExperimentAssignments;
};

/**
 * The feature flags of this render: what each layer above the space says, and how every flag resolved.
 *
 * Top-level for the reason `rsc` is: the overrides are written at the root — by whoever mounts the SDK, by the builder
 * forcing one — and an element scope owning `runtime` would keep a write from any depth to itself.
 */
/**
 * How a navigation goes: `external` leaves the space for a whole address; `replace` takes the place of the address the
 * visitor is on, so Back skips it — a sheet opened by `?stats=1` and closed, which Back reopened.
 */
/** How a navigation goes: off the site, in place of the current entry, and how a section it names is scrolled to. */
export type NavigateHow = { external?: boolean; replace?: boolean; scroll?: SectionScroll };

export type FlagsState = {
  overrides?: FlagOverrides;
  /** Where the visitor stands in the space's gradual rollouts, as the server that drew the page answered them. */
  rollout?: RolloutBuckets;
  /** Each declared flag's answer and the layer that gave it — what the dev tools show. The values alone are the
   *  `flags` source. */
  resolved?: Record<string, FlagResolution>;
};

/**
 * The A/B tests of this render. Top-level for the reason `flags` is: the server's answer is written at the root by
 * whoever mounts the SDK, and an element scope owning `runtime` would keep a write from any depth to itself.
 */
export type ExperimentsState = {
  /** The variants the server drew the page with — the browser hydrates with these, never a draw of its own. */
  server?: ExperimentAssignments;
  /**
   * The variants a tester forced (the dev tools' Experiments tab, an address's `?ab=`), only where debugging is
   * authorized: shown over the visitor's, never kept as theirs.
   */
  qa?: ExperimentAssignments;
  /** Every experiment's variant on this page: the forced ones, the server's, the visitor's kept and any drawn here. */
  assigned?: ExperimentAssignments;
  /**
   * The experiments drawn for this visitor on this page — by the server that drew it, or here: each reported once to
   * the space's analytics as one visitor of the variant drawn.
   */
  drawn?: string[];
};

export type CommonState = {
  schema: Schema;
  pageDefinitions: Record<string, Element>;
  style: Style;
  // Runtime: real source DATA, all under `runtime.sources.*` — globals (typed) plus scoped per-instance sources
  // (dynamic keys), combined by the store's deep-merge scope chain. `runtime.state` holds the user/application state
  // (writable at runtime via interactions), separate from source values. `runtime.elements` holds each element's
  // private UI state, keyed by element id (and a `scopePath` sub-key for duplicated instances like list rows); it is
  // ephemeral — excluded from persist and history — and exists so element state is uniformly observable in devtools.
  runtime?: {
    sources: RuntimeSourceValues & Record<string, unknown>;
    // Global State
    state?: Record<string, unknown>;
    /**
     * What the embedding application handed this space — its screens, who is signed in to IT, whatever a shell
     * needs to render. Written by whoever mounts the SDK and mirrored to `runtime.sources.host`.
     *
     * The counterpart of the `hostAction` step: without it that step is a one-way shout, because a shell cannot
     * list the host's screens unless the host can give it the list.
     */
    host?: Record<string, unknown>;
    /**
     * What the visitor decided of the site's cookies (`consent/`), as the cookie the `cookieConsent` element writes holds
     * it — or nothing while they decided nothing. Published as `consent`, and kept in step with the cookie.
     */
    consent?: ConsentDecision;
    /**
     * The test account a journey plays as (`tests.accounts`, its `as`), set through the dev tools' inspector: the page
     * reads it as the visitor signed in — the auth source, `can()`, the pages for signed-in visitors. Never a session the
     * server knows; only where the inspector is (a development page, a server's run of the journeys).
     */
    testAccount?: SignedInTestAccount;
    // Element State
    elements?: Record<string, unknown>;
  };
  // Data-source REGISTRY (authoring metadata: which sources exist + their fields). Only definitions for
  // enumeration + the builder editor — NOT the real values (those are in `runtime.sources`).
  sources?: Record<string, Source>;
  // Server-driven data (RSC), seeded at the SDK root from what the rendering server published. Top-level on purpose:
  // an element scope that owns `runtime` would keep a delegated `runtime.rsc.*` write to itself, and nothing but the
  // root ever owns `rsc`, so every write from any depth lands where the whole tree reads it.
  rsc?: RscState;
  flags?: FlagsState;
  experiments?: ExperimentsState;
  /**
   * What the space's audiences know of the visitor — returning, language, device — as the server that drew the page read
   * them from the request. Absent where no server drew it: the browser reads them itself (`browserVisitorFacts`).
   */
  visitor?: VisitorFacts;
  /**
   * The instant this page is drawn at, for what shows or says things by the time (`timeWindow`, `countdown`): the server's, when it drew the page —
   * the page hydrates at it, then follows its own clock — or the one the builder simulates (`simulated`), which it keeps.
   */
  clock?: { at: number; simulated?: boolean };
  // Where this origin runs server actions, seeded at the root from what the rendering server published. Top-level
  // beside `rsc` and for the same reason: nothing but the root owns it, and every depth reads it.
  actions?: ActionsState;
  /** Where this origin's realtime channels answer — absent in a render with no server, where no channel opens. */
  realtime?: { endpoint?: string; transport?: RealtimeTransport };
  /**
   * What names the space on those endpoints (`ServerSSR.credential`): the page's `render` key, for a page that renders
   * the space itself and calls a server of another origin. Sent with every call to them (`withServerCredential`).
   */
  serverCredential?: string;
  // How THIS render is happening. Seeded once at the root of whichever surface is mounting (the SDK, the builder) and
  // read from the store by everything below, instead of being threaded through every provider as five props.
  render?: RenderSettings;

  /**
   * The theme, mirrored from `themeStore` so the devtools store viewer answers "which theme is this" in one line.
   *
   * Bindings and `when` rules do NOT read this copy: like every other global they read `runtime.sources`, where
   * `GlobalSources` publishes the `theme` source for the area the space paints in.
   *
   * A MIRROR and never the source. The theme has to be readable by things that are not under any provider — the
   * dev-tools panel in its shadow root, an editor in a portal — which no app store can serve, so `themeStore` owns
   * it and `ThemeProvider` publishes it here. Write through `useTheme`/`setThemeMode`; writing this copy changes
   * the value nobody reads. Same contract `navigation` has below, for the same reason.
   *
   * Ephemeral: excluded from history (a toggle is not an edit) and not persisted here — `ThemeProvider` keeps it
   * in a cookie, which is the one place a server can read it back from.
   */
  theme?: { mode: Theme; resolved: ColorScheme; areas: Record<string, Theme> };

  // Navigation state, mirrored from the navigation provider so element bindings can read it as `navigation.*`. It is
  // ephemeral — excluded from persist and history — and exists so navigation state is uniformly observable in devtools.
  navigation: {
    urlSearchParams?: URLSearchParams;
    routeParams: RouteParams;
    queryParams: QueryParams;
    hostname: string;
    /** Scheme, host AND port — what a link needs to name this page absolutely. `hostname` has no port, which is why
     *  it answers `when` rules and cannot answer this. */
    origin: string;
    /**
     * The page's whole address — origin, path and query — as the server was asked for it and the browser shows it: what
     * a link that shares THIS page is. Known in the first paint, so a text built from it is right before hydration.
     */
    href: string;
    currentPageId: string;
    /**
     * Whether the page is embedded in another site — an iframe its server lets frame it (`server.embed`) — so a space
     * that is a site of its own too leaves its own bar and banners out there:
     * `visible: { source: 'navigation.embedded', template: '{{ not source }}' }`.
     */
    embedded: boolean;
    navigate: (url: string, how?: NavigateHow) => void;
    /**
     * Gets ready what following a link to `url` will need — the parts of the space its page is drawn from, when the
     * space is sent in parts — so the navigation does not wait for them. Nothing when there is nothing to get.
     */
    prefetch?: (url: string) => void;
    /**
     * Where a navigation is going while it waits for the destination's server data — `''` when none is. A link to a
     * page resolved on the server asks for that page's data before it goes, and the page on screen stays until then:
     * this is what a loading bar for it reads.
     */
    pendingLocation?: string;
  };
};

/** Not document state and not server data: the surface the schema is being rendered on. `previewMode` and
 *  `debugMode` change at runtime (the builder's preview toggle, shift+F12), so reads of these are reactive; the rest
 *  are fixed for the life of the render. */
export type RenderSettings = {
  previewMode?: boolean;
  debugMode?: boolean;
  /**
   * The space is drawn in the builder's canvas: what a visitor is assigned there is the author's to choose instead —
   * an A/B test shows the variant its settings name (`builderVariant`), and nothing is drawn or kept for a visitor.
   */
  builder?: boolean;
  renderMode?: RenderMode;
  environment?: Environment;
  isHydrating?: boolean;
  /**
   * Whether React has finished hydrating this render — false during the pass that has to match the server's markup,
   * true from the commit after it. Only ever true on a render that was hydrating in the first place; a client-only
   * render has no markup to match and never sets either flag.
   *
   * It exists because "this render came from SSR" and "the SSR markup has been reconciled" are different questions,
   * and everything that must not run until the second one has happened had no way to ask it. Restoring persisted
   * state is the case that forced it: what a browser kept from last time is, by definition, something the server
   * could not know, so applying it during the hydrating pass is a guaranteed mismatch — and React answers a mismatch
   * by throwing away the whole tree it happened in, not the one node.
   */
  hydrated?: boolean;
  /**
   * This space is over its plan's quota, as the SERVER decided when it metered the render.
   *
   * Not the visitor's tenant and not the page's either — it is a fact about the account behind the site, which is
   * why it rides the render surface rather than the schema: nothing an author writes can set it, and nothing in the
   * space's settings can turn it off.
   */
  overQuota?: boolean;
  /**
   * This space is under maintenance for this visitor, as the SERVER decided — not one of its own, nor holding its link:
   * the space's maintenance page is shown at whatever address (`isMaintenancePage`). Like `overQuota`, nothing an author
   * writes can set it.
   */
  maintenance?: { since: string; until?: string; message?: string } | false;
  /**
   * The space cannot be served as it should, as the SERVER decided — or the browser, for a server it cannot reach: the
   * space's unavailable page is shown at the address asked (`isUnavailablePage`). Nothing an author writes can set it.
   */
  unavailable?: UnavailableFacts | false;
  /**
   * This space has nearly spent its plan's allowance, as the SERVER decided when it metered the render: the page says so
   * before `overQuota` would. Like `overQuota`, nothing an author writes can set it.
   */
  quotaNear?: boolean;
  /**
   * The deployment's "Made with Plitzi" badge, as the SERVER decided when it metered the render: on a plan that does
   * not remove it — and where it leads, the deployment's own, so a site served on a test tier reports there. Like
   * `overQuota`, a fact about the account behind the site that nothing an author writes can set.
   */
  badge?: BadgeLinks | false;
  /**
   * Whether every element carries `data-plitzi-el="<its id>"`, which is what an end-to-end test addresses it by.
   *
   * On unless a deployment says otherwise, and that default is the point: a consumer's own suite has to work
   * against their own build without configuring anything, and the ids are already in the page — the schema the
   * browser hydrates from carries every one of them, so the attribute publishes nothing new.
   *
   * `authorSpace` returns the matching handles, so a spec names `handles.hero.cta` rather than a string somebody
   * has to keep in step with the document by hand.
   */
  testAttributes?: boolean;
  /**
   * Whether the page may write the document's head — its SEO title and description. On, as a page's own document is.
   *
   * Off where the page is drawn in a host whose document is not the page's: the builder's canvas, a space drawn inside
   * another one. A head manager writes the head of the document its code runs in, which there is the editor's — and the builder is itself
   * mounted in a page that manages that head, so a second manager under it rewrote the host's tags and took the
   * builder's own stylesheet away the moment a preview showed a page with SEO.
   */
  ownsHead?: boolean;
  /** What the server that wrote this document gives a page that says nothing (`Server.documentHead`); `false`, none did. */
  documentHead?: DocumentHeadDefaults | false;
  /**
   * Whether this space is drawn inside another one — the `plitziSdk` element, a plugin rendering a space. The
   * document is then the outer space's: this one wears its theme on its own root, keeps its stylesheet to that root,
   * and starts in the outer space's theme when its own is left to the machine.
   */
  enclosed?: boolean;
};

// `enabled` is the single answer to "is RSC live in this render": the schema asking for it is not enough, a server
// has to answer it (`endpoint`), which a client-only render has none of. `loaded` separates "no payload ever arrived"
// (the builder, an embed → providers fall back to mock data) from "it arrived and this element is not in it" (a
// provider that failed server-side → an error, never dressed up as content). `data` is keyed by element id.
/** Absent `endpoint` is the whole feature switch: a render with no server tier leaves every `serverAction` step
 *  inert instead of letting each click discover a 404. */
export type ActionsState = {
  endpoint?: string;
  /**
   * What this space can run, for the editor that offers it.
   *
   * Authoring data, seeded by the builder from the space's own actions and empty everywhere else — a published
   * page names one action and has no business holding a directory of the others. It is here rather than in
   * `BuilderState` because the step that reads it is registered by the SDK runtime, in the same place a
   * `navigate` step reads the page list: one vocabulary, and the options come from whoever knows them.
   *
   * A deployment answers it through `listActions`, so a self-hoster's own actions show up in their editor for the
   * same reason their own tasks do.
   */
  catalog?: ActionCatalogEntry[];
  /**
   * Whether the target this space publishes to can run actions AT ALL.
   *
   * Seeded by the builder from the space's deployments, and absent everywhere else — a rendered page does not need
   * to be told, it has an `endpoint` or it does not. It exists so a step can say "this space deploys nowhere that
   * runs server code" while it is being authored, rather than at the first click in production.
   */
  available?: boolean;
};

/** One action as a picker needs it: what to store, what to show, and what it takes. Never the flow itself. */
export type ActionCatalogEntry = {
  identifier: string;
  name: string;
  /** The fields the `call` trigger declares, so an editor can say what an action expects before it is called. */
  input: Record<string, ActionField>;
};

export type RscState = {
  enabled?: boolean;
  endpoint?: string;
  loaded?: boolean;
  data?: Record<string, unknown>;
  /**
   * True when the last refresh could not reach the server, so what every server element is showing is from before
   * that.
   *
   * A refresh failing is not an error — the payload is supplemental, and dropping it keeps the page working — but
   * silently keeping the old data is a page that looks current and is not. Published so an author can bind it and
   * say so; cleared by the first refresh that gets through.
   */
  stale?: boolean;
  /**
   * The location the payload in `data` was resolved for — `pathname + search`, as the request carried it.
   *
   * A route change in the browser renders the new page immediately, while the answer for it is still in flight.
   * Without this the payload sitting in the store is indistinguishable from one belonging to the page being
   * shown, and every element on it reads "no slice for me": a binding with no value leaves the element as it was
   * authored, so a visibility binding paints *visible* and an empty section is drawn and then corrected. Elements
   * compare this against where the visitor actually is, and a mismatch means "not mine yet" rather than "gone".
   */
  location?: string;
  /**
   * The space's unavailable page stands in for the page at `location`, and why — as the server answered with its whole
   * payload. A navigation asks for its destination before it goes, so what the server said of it waits here until the
   * visitor is there (`render.unavailable`, set as the page changes).
   */
  unavailable?: UnavailableFacts | false;
  /**
   * The elements a refresh in flight is asking about for the page on screen, by id — `*` for the whole payload.
   *
   * What makes a server provider's `isLoading` true while it is asked again (`performQuery`, `refreshSeconds`, a page
   * of a pager), as a browser provider's is while it refetches. A navigation's prefetch is for another page, and
   * marks nothing on this one.
   */
  refreshing?: Record<string, boolean>;
  /**
   * Why each server element failed on the page server since the page loaded, by id — said while developing (`$failed`)
   * and kept though the browser asked again and was answered: a provider the first paint and a crawler never get, which
   * `plitzi page check` says (`window.__plitzi.serverFailures()`).
   */
  failures?: Record<string, string>;
  /**
   * Names this SDK root, so the refreshes asked through any store under it — each element writes through a scoped store
   * of its own — are known to each other: one request per question, the newest question winning.
   */
  instance?: string;
  /** The page server's, while it draws a kept shell and resumes it: `SSRRscData.drawnApart`. */
  drawnApart?: string[];
};

export type BuilderState = CommonState & {
  // Presence: who else is editing this space right now, and what they are pointing at. Not document state — it is
  // excluded from history and never persisted — but it lives in the store so it is observable in the devtools like
  // everything else, and so any surface can read it without threading it through the network provider.
  // `pointers` is debug-only (see SubscriptionCollaboratorPointer): keyed by instanceId, written at a low rate
  // while debug mode is on and absent otherwise.
  collaboration: {
    collaborators: SubscriptionCollaborator[];
    pointers?: Record<string, SubscriptionCollaboratorPointer>;
    /**
     * The collaborator this person follows, by `instanceId` (a header avatar pressed): the canvas goes where their
     * cursor goes, and to the pages they open when the person lets it. Nobody followed, nothing moves on its own.
     */
    following?: string;
  };
  // Connector manifests available to this space, keyed by identifier. Editor-only: the builder needs endpoints and
  // operator names to offer a connector picker and typed filters, and this store is never serialized into the
  // published schema — which is what keeps the topology off the visitor's page.
  connectors: Record<string, SpaceConnector>;
  // Whether the space deploys anywhere that can run server code. Connectors resolve before the page reaches the
  // browser, so on a client-rendered deployment they resolve nowhere — the element settings say so rather than
  // offering a picker that cannot work in production.
  hasServerRendering: boolean;
  /**
   * A URL the author is trying the page ON, instead of the one the editor itself is open at.
   *
   * The builder's own address is `/spaces/12/builder`, so a page whose route takes a `:slug`, a variable that
   * switches on `?plan=pro`, or a binding that reads the hostname has nothing real to resolve against — the author
   * had to publish to find out what any of it does. What is set here is laid over what the browser gives, in the
   * one place that publishes `navigation.*`, so everything downstream of it — variable `when` rules, bindings,
   * server-driven elements, an action's input — sees the URL being tested and not the editor's own.
   *
   * Editor-only and never published: `navigation` still holds the resolved values, which is what the page reads.
   */
  urlTest?: UrlTest;
  /**
   * A journey is on the canvas — opened or played — and the page shows its visitor, as the server plays it: never the
   * editor's session, but the journey's test account (`as`, `runtime.testAccount`), a session it signs in to, or a guest
   * (the auth source empty, `can` false); its pages held to their access, which the canvas otherwise leaves open for
   * editing — a journey that met a guarded page passed on the server and failed here. Editor-only and never published.
   */
  journeyOnCanvas?: boolean;
  /**
   * The canvas shown to a guest — chosen in the State Manager's Visitor tab: the page as a visitor with no session sees
   * it, where it otherwise shows the editor's own. A test account is laid over it as `runtime.testAccount` instead.
   * Editor-only and never published; a journey on the canvas decides its own visitor.
   */
  canvasGuest?: boolean;
  /**
   * What the canvas's visitor is, for the space's audiences, as chosen in the State Manager's Visitor tab — over what
   * the builder says by itself: the device the canvas is sized as, the editor's language, a first visit. Editor-only and
   * never published; the canvas's preview shows the variants this visitor matches.
   */
  visitorSimulation?: Partial<VisitorFacts>;
  /** The instant the canvas's preview is shown at, chosen in the Visitor tab — the editor's clock until then. */
  simulatedAt?: number;
  /**
   * The A/B tests whose variant the canvas's preview shows was picked by hand, its shares set aside. Every other is drawn
   * by them, as a visitor's page draws it — the variant laid in `experiments.qa` — kept across a reload as a visitor's
   * cookie keeps it, drawn again for a new visitor. Editor-only and never published.
   */
  previewPicked?: string[];
  displayMode: DisplayMode;
  selector?: string;
  styleSelector?: string;
  styleVariant?: string;
  styleState?: StyleState;
  /** The ancestor class being edited under: `styleState`/`styleVariant` are then its, and neither means always. */
  styleAncestor?: string;
  /** The pseudo-element being edited (`before`, `placeholder`…) of whatever the other fields address. */
  stylePseudo?: StylePseudo;
  /** The condition being edited under (`motion-reduce`, a container query): the class's own rules, there. */
  styleCondition?: string;
  elementHovered?: string;
  elementSelected?: string;
  /**
   * The component open in the canvas instead of a page, by id. Editor-only: what the author is editing, never part
   * of the document — the canvas, the layers and the element tools then read the component's tree.
   */
  componentOpen?: string;
  setHovered: (elementId?: string) => void;
  setSelected: (elementId?: string, iframeDOM?: HTMLIFrameElement | null, force?: boolean) => void;
};

export type SdkState = CommonState & {};

// Render tracing (devtools Tracing tab). Fed by a React `<Profiler>` per element (see the tracing store/collector
// under `store/tracing`) and read by the devtools panel. The collector stores only React's raw, subtree-INCLUSIVE
// `actualDuration` per commit; SELF time (own work) is derived in the viewer from the schema tree, where `flat` is
// always available — so it never depends on capture-time instrumentation order.
export type RenderPhase = 'mount' | 'update' | 'nested-update';

// One profiled element render within a commit. `actualDuration` is React's subtree-INCLUSIVE time (cascades up, so
// ancestors like the page are always large). `baseDuration` is React's estimate of rendering the whole subtree
// without memoization. `parentId` is the nearest ancestor element in the REAL render tree (captured via
// ElementContext), so the viewer nests correctly even across schemas/rootIds (e.g. a layout rendered inside a page) —
// undefined only for the topmost element (the page root). Whether the element rendered ITSELF (vs only a descendant
// did) is derived in the viewer from self time: React propagates `actualDuration` additively, so a node that did no
// own work has self time of exactly 0 — "rendered" vs "bubbled" without any render-time instrumentation.
// One changed input of an element between two of its renders: the prop/data key and compact previews of its value
// before and after. `prev`/`next` referentially equal but shown identical is the classic unnecessary-re-render tell
// (a new object/array reference with the same content).
export type PropChange = {
  key: string;
  prev: string;
  next: string;
  // The reference changed but the shallow content is equal — a new object/array with the same values, i.e. the classic
  // missing-memo cause of an unnecessary re-render.
  ref?: boolean;
};

export type CommitElementRender = {
  /**
   * This INSTANCE, not this element.
   *
   * A controlled list renders the same element once per row, and the element's id is the same string every time. Keyed
   * by that, a hundred rows collapsed into one node: the flamegraph drew a single row carrying the last instance's
   * timing, and the ninety-nine renders that made the commit expensive were nowhere in it. This is the identity React
   * itself uses — one key per mounted component — so the tree the panel draws is the tree that rendered.
   */
  id: string;
  /** Which element this instance is, for the label, the schema lookup and the outline on the page. */
  elementId: string;
  parentId?: string;
  phase: RenderPhase;
  actualDuration: number;
  baseDuration: number;
  // Shallow diff of the element's inputs (props + element data) against its previous render, captured in `withElement`
  // under `debugMode`. An EMPTY array on an `update` means nothing the element reads changed — it re-rendered only
  // because an ancestor/context did, the prime suspect for an unnecessary re-render. Undefined on the SSR marker.
  changedProps?: PropChange[];
};

// A single store write that preceded a commit: the path that changed plus a compact `prev → next` preview of the value
// at that path, so the data-level cause is legible without expanding the store.
export type CommitCause = {
  path: string;
  preview?: string;
};

// A group of element renders React flushed together (same `commitTime`). `causes` are the store writes captured just
// before this commit (from nexus `subscribeChange`) — the "why did it render" at the data level.
export type CommitEntry = {
  commitId: number;
  timestamp: number;
  duration: number;
  elementCount: number;
  elements: CommitElementRender[];
  causes: CommitCause[];
};

// Accumulated render-tree info for one element INSTANCE, gathered across ALL commits (not just the latest).
// `parentId` is its real render-tree parent's instance key; `baseDuration` is the last value React reported (its
// no-memoization subtree estimate).
export type TracingTreeNode = {
  parentId?: string;
  baseDuration: number;
  /** Which element this instance is — see `CommitElementRender.id`. */
  elementId: string;
  /** The first commit it rendered in; absent means it was already there when the timeline started. */
  mountedAt?: number;
  /** The commit that removed it, which it is no longer part of; absent while it is on the page. */
  unmountedAt?: number;
};

// The whole known render tree, keyed by INSTANCE (not by element: a list renders one instance per row). Because it
// accumulates across commits, the viewer can rebuild the FULL tree for any single commit — including instances that
// did NOT render in it — so rendered nodes nest under their real (possibly non-rendered) ancestors and self time
// isn't misattributed, and untouched branches show as hatched.
export type TracingTree = Record<string, TracingTreeNode>;

/**
 * One server action this page started, as the dev-tools show it back.
 *
 * Recorded by the `runServerAction` step itself, so it covers what no network tab makes legible: which action was
 * named, in which mode, what the server answered, and — when debugging this page is authorized — the STEPS the flow
 * ran on the other side. A `detached` run has no answer to await and a `stream` returns before its frames arrive, so
 * both are invisible without a record of their own; a `render` run is invisible by nature, since the server did it
 * while building the page and no step here ever called it.
 */
export type ActionRunEntry = {
  /** Local to this page: assigned when the run is SENT, which is before any server run id exists. */
  id: string;
  actionId: string;
  mode: 'await' | 'detached' | 'stream' | 'render';
  /** The server's own id, once it answers. Absent for a run that never reached one. */
  runId?: string;
  status: 'running' | 'completed' | 'failed' | 'accepted' | 'queued' | 'streaming' | 'skipped' | 'aborted';
  /** The server's vocabulary when it refused: `duplicate`, `over_capacity`, `recursion`, `forbidden`… */
  reason?: string;
  /** What went wrong, when anything says so. Never a credential — the server redacts before answering. */
  error?: string;
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
  /** Chunks a streaming run emitted, in order. */
  progress: unknown[];
  /**
   * What the flow DID, step by step — its order, each step's outcome, and the one that broke it.
   *
   * Sent to any page whose debugging is authorized, because it says nothing a step was given or returned: those
   * are in the trace below.
   */
  steps?: ActionRunStep[];
  /** The server element a `render` run fed. A page has several, and each is a different flow. */
  elementId?: string;
  /** The steps WITH what each one read and answered. Authoring requests and dev servers only. */
  trace?: Record<string, unknown>[];
  /**
   * Whether this run can still be stopped from the panel.
   *
   * True while it is in flight and the step that started it is still holding the handle. It is what lets the
   * dev-tools offer a Cancel on a run that is happening rather than on one that already ended.
   */
  cancellable?: boolean;
  startedAt: number;
  endedAt?: number;
};

export type ActionRunsState = {
  runs: ActionRunEntry[];
};

export type TracingState = {
  // True once any profiled element has committed — i.e. `debugMode` is on in the element tree, so instrumentation is
  // live. The devtools panel renders outside the service provider and can't read `debugMode` directly, so it relies
  // on this flag to know tracing is available.
  enabled: boolean;
  // True when this app was rendered from SSR output and hydrated on the client (the `hydrateRoot` path), as opposed
  // to a pure client `createRoot`. Lets the viewer tell a real hydration commit from an ordinary client initial mount
  // — both have React phase `mount`, so phase alone can't distinguish them.
  hydrated: boolean;
  commits: CommitEntry[];
  tree: TracingTree;
};
