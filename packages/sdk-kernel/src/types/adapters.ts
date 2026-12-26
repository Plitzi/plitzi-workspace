import type {
  SSRChangePage,
  SSRChangeQuery,
  SSRCommentQuery,
  SSRCredential,
  SSRGrant,
  SSRRequest,
  SSRResponseHelpers,
  SSRSession,
  SSRTemplateProps,
  SSRWriteContext
} from './pipeline';
import type {
  BadgeLinks,
  ActionEntry,
  ActionRunReport,
  ActionTaskDescriptor,
  AnalyticsConfig,
  ConnectorEntry,
  DataDraft,
  DataSaveResult,
  Environment,
  FunctionsDraft,
  FunctionsSaveResult,
  OfflineDataRaw,
  PluginSource,
  SSRRscData,
  SSRUser,
  Schema,
  SessionScope,
  SpaceDomainRelease,
  SpaceMaintenance,
  SpaceMaintenanceOutcome,
  SpaceMaintenanceStatus,
  SpaceReleaseOutcome,
  SpaceReleases,
  SpaceRevision,
  Style
} from '@plitzi/sdk-shared';
import type { ActivityReader, SpaceActivityPage, SpaceActivityQuery } from '@plitzi/sdk-shared/activity';
import type {
  BranchComparison,
  BranchOutcome,
  BranchRefusal,
  BranchSummary,
  MergeChoice,
  OpenBranch,
  WorkingPlace
} from '@plitzi/sdk-shared/branches';
import type { CommentPerson, CommentStatus, CommentThread, CommentWrite } from '@plitzi/sdk-shared/comments';
import type { FlagOverrides } from '@plitzi/sdk-shared/flags';
import type {
  DecisionNote,
  DecisionWriteOutcome,
  DeliveryNotes,
  DeliveryNotesOutcome,
  SpaceDelivery
} from '@plitzi/sdk-shared/handover';
import type { InstructionsDraft } from '@plitzi/sdk-shared/instructions';
import type { TSpaceEntitlements } from '@plitzi/sdk-shared/network';
import type { ContentSecurity, ResponseHeaders } from '@plitzi/sdk-shared/responseSecurity';
import type { ReviewRequestOutcome, ReviewStatus, VersionReview } from '@plitzi/sdk-shared/reviews';
import type {
  Sketch,
  SketchIssue,
  SketchOperation,
  SketchPage,
  SketchRefusal,
  SketchSummary,
  SketchUsageRead,
  SketchWriteOutcome
} from '@plitzi/sdk-shared/sketch';
import type { TenantAddressing } from '@plitzi/sdk-shared/tenants';

/**
 * A domain's own security, where its owner chose it.
 *
 * - `hsts`: `'host'` — browsers keep to https on this host alone; `'subdomains'` — on every sub-domain of it too, which
 *   on a domain of the owner's own reaches hosts this server does not serve, so it is theirs to ask for; `'off'` —
 *   nothing.
 * - `cspMode`: the mode of the page's Content-Security-Policy here — its scripts and every kind of content listed
 *   (`contentSecurity`) — over the server's (`SSRPageSecurityConfig.cspMode`), `'off'` for none.
 * - `frameAncestors`: the sites that may put this domain's pages in an iframe (`https://shop.example`), beside those the
 *   space allows everywhere (`SSRSpaceDeployment.frameAncestors`). A domain with any writes its cookies
 *   `SameSite=None`, so a visitor signed in on it is signed in inside those sites' pages too.
 * - `contentSecurity`: the sources each kind of content its pages load may come from (`img-src`, `connect-src`…),
 *   beside the server's (`SSRPageSecurityConfig.contentSecurity`) — reported or enforced as its `cspMode` says.
 * - `headers`: headers of its own on every response, over the server's (`SSRSecurityConfig.headers`).
 *
 * Both are read as `checkContentSecurity` and `checkResponseHeaders` (`@plitzi/sdk-shared/responseSecurity`) leave them:
 * what resolves a host checks what it hands over.
 */
export type SSRDeploymentSecurity = {
  hsts?: 'off' | 'host' | 'subdomains';
  cspMode?: 'off' | 'report-only' | 'enforce';
  frameAncestors?: string[];
  contentSecurity?: ContentSecurity;
  headers?: ResponseHeaders;
};

/**
 * The tenant a request resolved to, in a space that serves many tenants: named by where the request
 * arrived — a domain, a sub-domain, a path — and never by anything it carries. `brand` is as stored; the page reads it
 * against the space's contract (`brandOf`), which only the document holds.
 */
export type SSRTenant = {
  id: string;
  slug: string;
  name: string;
  /** Changes whenever the tenant does: part of every cache key a render is kept under, as `flagsVersion` is. */
  version: string;
  brand: Record<string, unknown>;
  /** The plan it was given, as stored: the page reads it against the contract (`tenantPlanOf`); none, the default. */
  plan?: string | null;
  addressedBy: TenantAddressing;
  /**
   * The path the tenant was named by (`/acme`), when it was a path: taken off the request before any route reads it,
   * and put back in front of every link and every request the page makes.
   */
  basePath?: string;
  /**
   * The sites that may put this tenant's pages in an iframe (`https://lolanails.example`) — its own website embedding
   * its booking — beside those its space and its domain allow. Another tenant's pages are not framed by them.
   */
  frameAncestors?: string[];
};

export type SSRSpaceDeployment = {
  /** The tenant the request named, in a space that serves many — absent everywhere else. */
  tenant?: SSRTenant;
  /** Who may put this space in an iframe, as CSP `frame-ancestors` sources (e.g. `'self'`, `https://acme.com`,
   *  or `*`). Resolved per space by the consumer, because only it knows the domains that space declares — a
   *  published space must not be framable from a site its owner never allowed. Omitted → the server's own
   *  `frameOptions` default stands. */
  frameAncestors?: string[];
  /** What this host's pages are held to, for a deployment that lets each domain say: absent, the server's own. */
  security?: SSRDeploymentSecurity;
  environment?: Environment;
  /**
   * The Site passwords that open this host, any one of them (the basic-auth stage): a domain's own, or — a version's
   * preview — every one its space's addresses ask. None, or empty, and the host is open.
   */
  credentials?: SSRCredential[];
  spaceId?: number | null;
  revision?: number;
  /**
   * A branch of `environment`, by name, previewed at its address: its design drawn over the environment's code, data
   * and flags, which a branch never carries. Every read of the document (`adapters.space.document`, `version`, `held`)
   * is asked at this place, and the page cache is keyed by it.
   */
  branch?: string;
  /**
   * The version whose server half runs here — its actions, connectors, functions and data —, when it is another than
   * the environment's own: a version's tests, played before it is published. What runs still runs in `environment`: its
   * `kv`, its tenants, its jobs and its topics are that one's, so trying a version writes nothing where it will serve.
   */
  version?: SpaceRevision;
  /**
   * This environment of the space is under maintenance (`SpaceMaintenance`): nothing of it runs — no call, route,
   * server element, webhook, job or schedule, whoever asks — and every page is its maintenance page, sent with a 503,
   * to its visitors and its own people alike: only an author's preview (`authoring`) draws its pages. Resolved with the
   * host, so it is read and kept with it: the deployment drops the host's resolution when it turns maintenance on or off.
   */
  maintenance?: SpaceMaintenance;
  /**
   * What this space's feature flags are at, for a deployment that keeps them apart from its revisions — a hash that
   * changes exactly when they do. Part of every cache key a render is kept under (the page, its server data, the space
   * read for it), so a flag turned in production reaches the next request while the revision stays the same. Absent,
   * the flags change only with the revision, and the revision alone keys the caches.
   */
  flagsVersion?: string;
  /**
   * This render is an author looking at their own work — the builder's preview — rather than a visitor being
   * served. Metering skips it: nobody should be billed for editing.
   *
   * It is a property of HOW the request resolved, not of the environment it renders. Those two look the same
   * from the render's side and are not: a space's free preview sub-domain serves the live editing environment
   * to the public, so "which environment" cannot tell an author apart from a visitor. Only the resolver knows,
   * which is why it says so here.
   */
  authoring?: boolean;
  /**
   * This address is never for search — a snapshot's preview, made for people to look at before any domain serves it:
   * every page answered on it says `X-Robots-Tag: noindex, nofollow`, whatever the plan or the page's own robots say.
   */
  noindex?: boolean;
  /**
   * The origins of the credential that chose this space — set only when one did rather than the host (`renderGrant`):
   * a page of one of them renders the space itself and is answered its document across origins.
   */
  grantOrigins?: string[];
  /**
   * What the draft (`main`) is at, when the deployment can say: changed by every write that changes what a page of it
   * draws — its schema, its style, its data, its server code. With it, a draft's pages are kept like a revision's,
   * under it, so a write is never answered with the page before it; without it, a draft is never kept.
   */
  draftVersion?: string;
  /**
   * How many pages of this space one process renders at once, when the deployment says (its plan's) — the server's
   * `renderLimit.perSpace` otherwise, and no limit without either. A kept page takes no turn; a page past it waits
   * for one (`renderLimit.waitMs`) and is answered 503 when none comes.
   */
  renderLimit?: number;
  templateProps?: SSRTemplateProps;
  pluginNames?: string[];
  pluginSources?: Record<string, PluginSource>;
  error?: {
    code: number;
    message: string;
  };
};

/** Semantic + machine-readable metadata for one element type, so the MCP can tell an agent what the type DOES
 *  (not just that it exists) AND validate against it. `category` groups it (e.g. provider, structure, media);
 *  `custom` marks a plugin-provided type. The MCP keys strict-vs-lenient validation off `custom`: a `custom:false`
 *  (default sdk-elements) type is authoritative — an unknown attribute/setState key on it is an error — while a
 *  `custom:true` (plugin) type is best-effort (warnings only), since its metadata is a manifest snapshot. */
export type ComponentCatalogEntry = {
  label?: string;
  description?: string;
  category?: string;
  custom?: boolean;
  /** The type's attribute/prop keys — the authoritative set for a default type (setState `key` when
   *  category="attribute", and type-prop validation). Absent when unknown (e.g. a plugin with no manifest). */
  attributes?: string[];
  /** The type's `definition.styleSelectors` keys (slots) — setState `key` when category="state" is
   *  `visibility` or `styleSelectors.<selector>`. */
  styleSelectors?: string[];
  /** The type's intrinsic base default CSS (its `defaultStyle.style.base.default`) — the declarations the element
   *  renders with before any class is attached, e.g. `text` defaults to `{ display: 'inline' }`. The MCP surfaces
   *  it so an agent styles against the real starting point instead of assuming `display: block`. */
  defaultStyle?: Record<string, string>;
  /** Binding targets the type exposes, from the plugin manifest's `defaultStyle.bindingsAllowed`. */
  bindingsAllowed?: { attributes?: string[]; initialState?: string[] };
  /** The attributes a role that edits the content and not the design may change: its words, a link, a
   *  picture. Absent, none — an element of the type is the design's alone. */
  contentAttributes?: string[];
};

/** Element type → its semantic metadata, keyed by the `type` string used in the schema. Covers BOTH the default
 *  sdk-elements types (custom:false, authoritative) and the plugin (custom:true) element types installed on a
 *  space, so the MCP can validate types/attributes dynamically per space instead of against a hand-mirror. */
export type ComponentCatalog = Record<string, ComponentCatalogEntry>;

/** A picture a deployment made of a space for its shared links (`space.shareImage`), and what tells one apart from the next. */
export type SSRShareImage = {
  data: Uint8Array;
  /** `image/jpeg`, `image/png`. */
  mimeType: string;
  /** Changes when the picture does: its ETag. */
  version: string;
};

/**
 * One of a space's credentials, as the deployment keeps it: what it is (`kind` — `custom` for one a space's author made,
 * `smtp`, `stripe`, `paypal`, `paddle`, or the deployment's own) and its values, text by name. The platform decides which
 * kinds each use reads — a connector only `custom` ones — so a credential reaches nothing it was not made for.
 */
export type SpaceCredential = { kind: string; values: Record<string, string> };

/**
 * A space as a deployment serves it: which space a request is, its documents, and everything of it a run reads — at the
 * revision the request serves (`at`), always a concrete one: the draft, a revision, or with `latestRevision` the one a
 * domain that follows its environment serves (`withSpaceReads`). Information from outside, given once (`adapters.space`): the page server, the
 * actions engine and its worker all read it from here. What a run reads is typed loosely here and checked as it is read.
 */
export type SpaceAdapter = {
  /**
   * Which space, environment and revision a request resolves to. Optional here for the same reason as
   * `document`: the MCP resolves its space from the request token (`authoring.grant`), never from the host.
   *
   * Asked on EVERY request, not only a page's: what the page fetches after it — `/_plitzi/space/<hash>.json`, `/_action`,
   * `/fn/…`, `/_realtime` — is resolved again, and carries nothing of the page's address but its host (and the
   * visitor's credentials). So a space is chosen by the host — a domain, a sub-domain (`wildcardSubdomain`) — or by a
   * credential (`authoringPreview`): one chosen by the page's path or query is lost on the requests that follow it.
   */
  resolve?: (req: SSRRequest) => Promise<SSRSpaceDeployment>;
  /** The space's render payload. Optional HERE and required by a page server (see {@link SSRPageAdapters}): a
   *  dedicated MCP server renders nothing, reads schema and style through its own adapters, and had to hand this
   *  one over anyway for the type to be satisfied — an adapter it never called.
   *
   *  Asked at the revision the request resolved to, as it is — unlike what a run reads (`latestRevision`): `0` in a
   *  published environment is that environment's latest, which this answers itself, since the page server keys what
   *  it keeps of a page by that address (a publish moves no key). So does `version`. */
  document?: (spaceId: number, place: WorkingPlace, revision?: number) => Promise<OfflineDataRaw | undefined>;
  /**
   * The space whole — its style's `platform` with it — as an edit reads it: what a preview applies operations to before
   * it renders. Given when `document` hands a render only its part of the style (a page never needs the editor's
   * `platform`); absent, `document` is read, and has to hold the whole style.
   */
  editableDocument?: (spaceId: number, place: WorkingPlace, revision?: number) => Promise<OfflineDataRaw | undefined>;
  /**
   * What the space's document is at, without reading it — anything that changes whenever the document does (a row's
   * `updatedAt`, a hash); undefined, there is no such document. Given, the server keeps the documents it parsed in this
   * process and reads one again (`document`) only when this answers otherwise, so a request asks a few bytes rather
   * than megabytes. Left out, `document` is asked every time.
   */
  version?: (spaceId: number, place: WorkingPlace, revision?: number) => Promise<string | undefined>;
  /**
   * The document this process holds, its version (`version`) asked within the last few seconds, asking nothing:
   * undefined when it holds none, or none asked lately. Set by the server on a space with both `document` and `version`
   * (`withHeldDocuments`) — a deployment gives none. What a request asks before it knows it renders: a page served
   * from the cache reads no document.
   */
  held?: (spaceId: number, place: WorkingPlace, revision?: number) => Promise<OfflineDataRaw | undefined>;
  /**
   * The picture this deployment makes of a space for a shared link — what a page shows when neither it nor the space
   * names one (`settings.shareImage`). Given, a page with none names `DEFAULT_SHARE_IMAGE` on its own host, and this
   * answers it; undefined there is a 404. Left out, such a page names no picture, and a link to it is a bare card.
   * The deployment decides how it is made — Plitzi draws the space's home page — and when it is made again: asked for
   * the revision the address serves, so a version published anew has a picture of its own.
   */
  shareImage?: (space: {
    spaceId: number;
    environment: string;
    revision: number;
  }) => Promise<SSRShareImage | undefined>;
  /** Called by the RSC endpoint, and once per page render, to fetch server-side data for server components.
   *  See {@link SSRRscContext} for what it is given. */
  rscData?: (context: SSRRscContext) => Promise<SSRRscData>;
  /**
   * The latest revision published of an environment — none, nothing is published there. Given, a read asked at
   * `revision: 0` of a published environment (a domain that follows it) is read at this revision, and not read at all
   * where there is none: a page and the code it runs ship together. Left out, the space keeps no revisions, and every
   * member is asked at what the request resolved to. Asked once per revision a run carries; keep it cheap.
   */
  latestRevision?: (spaceId: number, environment: string) => Promise<number | undefined>;
  /**
   * One of its actions at a revision: an `ActionEntry`, checked as it is read. Optional beside `actions`, which it is
   * found in when left out — given, it is read alone (a store that reads one row is spared listing them all).
   */
  action?: (spaceId: number, actionId: string, at: SpaceRevision) => Promise<unknown>;
  /** Every action of the space at a revision — what its schedules are read from. Given (or `action`), its actions run. */
  actions?: (spaceId: number, at: SpaceRevision) => Promise<unknown[]>;
  /** Which spaces have something scheduled — the periodic reconcile's safety net. */
  scheduled?: () => Promise<number[]>;
  /** One of its connectors' manifest, as of a revision, checked as it is read. */
  connector?: (spaceId: number, connectorId: string, at: SpaceRevision) => Promise<unknown>;
  /** One of its credentials, `{ kind, values }` (see {@link SpaceCredential}); none, it has not got it. */
  credential?: (spaceId: number, identifier: string) => Promise<SpaceCredential | undefined>;
  /** Its own functions as of a revision — `SpaceFunctions` in `@plitzi/sdk-actions/functions`. */
  functions?: (spaceId: number, at: SpaceRevision) => Promise<unknown>;
  /** The server halves of the plugins it uses, by plugin type — a `SpaceFunctions` each. */
  pluginFunctions?: (spaceId: number, at: SpaceRevision) => Promise<unknown>;
  /**
   * Its own data as of a revision — what a project keeps in `src/data/`, kept privately and frozen with each publish —
   * as its files' text by path (`products.json`). A provider resolved on the server whose `query` is `/data/<file>` reads
   * it, and a function's `ctx.data`; no browser is answered it. Given none, `dataDir` is read.
   */
  data?: (spaceId: number, at: SpaceRevision) => Promise<unknown>;
  /** The feature flags it declares as of a revision — what a flow reads as `{{ flags.<name> }}`. */
  flags?: (spaceId: number, at: SpaceRevision) => Promise<Schema['flags']>;
  /**
   * Whether an environment of the space is under maintenance (`SSRSpaceDeployment.maintenance`), asked by the engine
   * before every run, whatever started it — a job waits until it is over, a schedule skips its fires — so answer it
   * from what the deployment keeps (a cache its toggle invalidates), never a database read per run.
   */
  maintenance?: (spaceId: number, environment: Environment) => Promise<SpaceMaintenance | undefined>;
};

/**
 * What an agent reads and writes of a space's draft through the MCP (`adapters.authoring`): its documents, its server
 * code and data, its history and releases, and who may ask. Each part is optional — without it the MCP offers nothing of
 * it — and a part's `save` is optional too, for a deployment that only lets agents read.
 */
/** A space the member behind an agent's connection may reach, as Plitzi's consent screen lists it. */
export type AgentSpace = {
  name: string;
  /** Where the person sees it — its own address — so they can tell two of the same name apart. */
  address?: string;
  /** The one this connection works on. */
  current: boolean;
};

export type AuthoringAdapter = {
  /** Resolve the grant the MCP request operates under, from the verified `Authorization` bearer. The consumer
   *  owns the JWT secret and the authorization model, so it decides here; the MCP service stays stateless.
   *  Returns undefined when the token is missing or invalid. Required for the `mcp` service to serve any
   *  request. `canWrite` is what separates a read-only bearer from one that may change the space — the MCP
   *  refuses every write tool without it, and never infers the answer from the token itself. */
  grant?: (req: SSRRequest) => Promise<SSRGrant | undefined>;
  /**
   * Whether the tool calls a request carries may run — asked once per request that makes any, with how many it makes.
   * A refusal's `error` is what the agent reads as each call's result, so it says why and the way past it (a plan's
   * daily ceiling, say). Omitted, every call runs.
   */
  admit?: (req: SSRRequest, calls: number) => Promise<{ error: string } | undefined>;
  /**
   * The spaces the member behind an `agent` grant may reach, the grant's own marked `current`: what an agent answers a
   * person who asks it to work on another — a connection is one space, and moving it is the person's reconnection.
   * Omitted, the agent says only that, without naming them.
   */
  spaces?: (grant: SSRGrant) => Promise<AgentSpace[]>;
  /** The element schema and the style document, whole (with `platform`/`mode`), for the MCP tools to read and write. */
  schema?: {
    get: (spaceId: number, place: WorkingPlace) => Promise<Schema | undefined>;
    /**
     * Persist the schema mutated by `apply`. Omitted, `apply` reports `persisted: false`. `read` is the schema as the
     * agent read it: what somebody else saved since is in neither, and is to be kept (`joinSchema`).
     */
    save?: (
      spaceId: number,
      place: WorkingPlace,
      schema: Schema,
      write: SSRWriteContext,
      read: Schema
    ) => Promise<void>;
  };
  style?: {
    get: (spaceId: number, place: WorkingPlace) => Promise<Style | undefined>;
    /**
     * Persist the style mutated by `apply`, as given: `style.cache` arrives already compiled — the renderer serves that
     * string and nothing else, so recomputing it is not a detail to delegate. Omitted, `apply` reports `persisted: false`.
     * `read` is the style as the agent read it, as the schema's is (`joinStyle` compiles what the two come to).
     */
    save?: (spaceId: number, place: WorkingPlace, style: Style, write: SSRWriteContext, read: Style) => Promise<void>;
  };
  /** Read the semantic catalog of the space's PLUGIN (custom) element types — label/description/category from
   *  each installed plugin's manifest — so the MCP `plitzi://types` resource can explain what custom elements do.
   *  The MCP already knows the built-in types. When omitted, custom types surface with their observed label only. */
  components?: (spaceId: number, place: WorkingPlace) => Promise<ComponentCatalog | undefined>;
  /**
   * The space's connectors, so the MCP can list them and author provider elements against them. Space-level server-side
   * state: the manifests name endpoints and an auth scheme, so this never feeds a browser. Without `save`/`delete`,
   * connector ops apply in memory only and `apply` reports `persisted: false`.
   */
  connectors?: {
    list: (spaceId: number) => Promise<ConnectorEntry[] | undefined>;
    save?: (spaceId: number, entry: ConnectorEntry, write: SSRWriteContext) => Promise<void>;
    delete?: (spaceId: number, connectorId: string, write: SSRWriteContext) => Promise<void>;
  };
  /**
   * The space's server actions, so the MCP can list them and author flows against them, and the tasks a flow can be built
   * from — what THIS deployment can run (`ActionTaskDescriptor`). Never a browser payload. Without `save`/`delete`, action
   * ops apply in memory only.
   */
  actions?: {
    list: (spaceId: number) => Promise<ActionEntry[] | undefined>;
    tasks?: (spaceId: number) => Promise<ActionTaskDescriptor[] | undefined>;
    save?: (spaceId: number, entry: ActionEntry, write: SSRWriteContext) => Promise<void>;
    delete?: (spaceId: number, actionId: string, write: SSRWriteContext) => Promise<void>;
  };
  /**
   * The space's own functions: the draft's source files, which copy of them it is and what they declare; saving them
   * whole (`base` is the version the agent read — a draft that moved on since is refused); and Try, one task run in the
   * sandbox for the person behind the agent. Without it, the MCP offers no functions resource and refuses the ops.
   */
  functions?: {
    get: (spaceId: number) => Promise<FunctionsDraft | undefined>;
    save?: (
      spaceId: number,
      files: Record<string, string>,
      base: string,
      write: SSRWriteContext
    ) => Promise<FunctionsSaveResult>;
    try?: (
      spaceId: number,
      task: string,
      params: Record<string, unknown>,
      write: SSRWriteContext
    ) => Promise<ActionRunReport>;
  };
  /**
   * The space's own data: the draft's JSON files its server providers read (`/data/<file>`) and which copy they are, and
   * saving them whole (`base` as for functions). Without it, the MCP offers no data resource and refuses the data ops.
   */
  data?: {
    get: (spaceId: number) => Promise<DataDraft | undefined>;
    save?: (
      spaceId: number,
      files: Record<string, string>,
      base: string,
      write: SSRWriteContext
    ) => Promise<DataSaveResult>;
  };
  /**
   * The space's own instructions for agents — its notes and its skills (`@plitzi/sdk-shared/instructions`): said in the
   * primer and offered as skills beside Plitzi's own. Read alone: an agent offers a change to them, and a person makes
   * it. Without it, the MCP says nothing of any.
   */
  instructions?: { get: (spaceId: number) => Promise<InstructionsDraft | undefined> };
  /**
   * Play the space's e2e tests on its draft, in a browser of the deployment's — those named, or all: each
   * test's result, or why none was run there. When omitted, an agent's e2e tests are said as not run.
   */
  e2e?: (spaceId: number, ids: readonly string[]) => Promise<{ results: unknown[] } | { notRun: string }>;
  /** What the space's plan includes (`TSpaceEntitlements`), for the primer to say before an agent plans work the space
   *  cannot ship. Omitted — a self-hosted deployment — everything is included and the primer says nothing of a plan. */
  entitlements?: (spaceId: number) => Promise<TSpaceEntitlements | undefined>;
  /**
   * The space's own render credential (its public key), which a browser rendering a draft of it presents: the
   * renderer's address names no space, and a draft is served only where its space is named. Absent, a look's picture
   * is taken without it — which works only when the renderer's address is the space's own host.
   */
  renderCredential?: (spaceId: number) => Promise<string | undefined>;
  /** The space's change history, read-only: what every writer saved, and for whom. When omitted, the MCP offers no
   *  history resource. */
  changes?: (spaceId: number, place: WorkingPlace, query: SSRChangeQuery) => Promise<SSRChangePage>;
  /** What happened on the space after a cursor — the draft changed, a version went out, an action failed — waiting up
   *  to `query.wait` seconds when nothing has yet. `reader` is who asks, so their own writes can be left out; `signal`
   *  ends the wait when the client goes. When omitted, the MCP offers no `plitzi_activity`. */
  activity?: (
    spaceId: number,
    query: SpaceActivityQuery,
    reader: ActivityReader,
    signal?: AbortSignal
  ) => Promise<SpaceActivityPage>;
  /**
   * The space's comment threads: read, and written for the member an agent acts for — a new thread on an element, a
   * reply, a status, an assignment — each told to the editors open on the space and kept in its activity. A refusal
   * rejects with what to write instead. When omitted, the MCP offers no `plitzi_comments` nor `plitzi_comment`.
   */
  /**
   * The space's sketches: read, and written for the member an agent acts for — every write applied through
   * `sdk-authoring` as an agent's is held to it, whole or not at all — each told to the builders open on the space. A
   * refusal is answered, never thrown. When omitted, the MCP answers that the deployment keeps no sketches.
   */
  sketches?: {
    list: (spaceId: number) => Promise<{ sketches: SketchSummary[]; usage: SketchUsageRead }>;
    read: (
      spaceId: number,
      sketchId: string
    ) => Promise<
      { sketch: Sketch; pages: Record<string, SketchPage>; problems: Record<string, SketchIssue[]> } | undefined
    >;
    create: (spaceId: number, title: string, pages: string[], write: SSRWriteContext) => Promise<SketchWriteOutcome>;
    write: (
      spaceId: number,
      sketchId: string,
      operations: SketchOperation[],
      write: SSRWriteContext
    ) => Promise<SketchWriteOutcome>;
    remove: (
      spaceId: number,
      sketchId: string,
      write: SSRWriteContext
    ) => Promise<{ done: true; pages: number; pictures: number } | SketchRefusal>;
  };
  comments?: {
    list: (spaceId: number, place: WorkingPlace, query: SSRCommentQuery) => Promise<CommentThread[]>;
    /** Who a message may mention and a thread be assigned to: everyone who reaches the space. */
    people: (spaceId: number) => Promise<CommentPerson[]>;
    /**
     * How many threads a guest wrote in wait for the team's approval. `list` never answers them, nor do the writes act
     * on one: a guest's words are no member's ask until someone of the team says so.
     */
    awaitingApproval: (spaceId: number, place: WorkingPlace) => Promise<number>;
    /** A thread on an element of the space, or — `sketch` — on a layer or an object of a sketch's page. */
    open: (
      spaceId: number,
      place: WorkingPlace,
      asked: { elementId: string; context: unknown; body: string; sketch?: { sketchId: string; pageId: string } },
      write: SSRWriteContext
    ) => Promise<CommentWrite>;
    /** A reply — on a thread shared with a client, an internal note of the team when `internal`: the client never reads it. */
    reply: (
      spaceId: number,
      place: WorkingPlace,
      threadId: string,
      body: string,
      write: SSRWriteContext,
      options?: { internal?: boolean }
    ) => Promise<CommentWrite>;
    setStatus: (
      spaceId: number,
      place: WorkingPlace,
      threadId: string,
      status: CommentStatus,
      write: SSRWriteContext
    ) => Promise<CommentThread>;
    /** The thread given to a person who reaches the space, or to nobody (`null`). */
    assign: (
      spaceId: number,
      place: WorkingPlace,
      threadId: string,
      userId: number | null,
      write: SSRWriteContext
    ) => Promise<CommentThread>;
  };
  /**
   * A space's releases: every domain with what it serves, one domain's history, a publish and a rollback —
   * each held to the deployment's own rules (who may publish, the plan, the revision's tests), a refusal answered as
   * data in its words. When omitted, the MCP offers no `plitzi_releases`, `plitzi_publish` nor `plitzi_rollback`.
   */
  /**
   * A space's branches. `open` (`OpenBranch`): what an agent's `branch` is checked against — a name not among them is
   * refused, naming them, and never read as the draft — and what the primer lists. The rest, for an agent as for a
   * person: listed, one compared with the draft, made from it, brought up to it, merged into it — once a review
   * approves it as it is — and removed, each held to the deployment's rules (the plan, who may design the space), a
   * refusal answered as data in its words. When omitted, the MCP works on the draft alone, refuses a branch saying the
   * deployment keeps none, and offers no `plitzi_branches`.
   */
  branches?: {
    open: (spaceId: number) => Promise<OpenBranch[]>;
    list: (spaceId: number) => Promise<BranchSummary[]>;
    compare: (spaceId: number, name: string) => Promise<BranchComparison | BranchRefusal>;
    create: (spaceId: number, name: string, write: SSRWriteContext) => Promise<BranchOutcome>;
    update: (
      spaceId: number,
      name: string,
      choices: Readonly<Record<string, MergeChoice>>,
      write: SSRWriteContext
    ) => Promise<BranchOutcome>;
    /** `despiteTests`: why it is merged with the space's tests not passing on it. */
    merge: (
      spaceId: number,
      name: string,
      asked: { close: boolean; despiteTests?: string },
      write: SSRWriteContext
    ) => Promise<BranchOutcome>;
    remove: (spaceId: number, name: string, write: SSRWriteContext) => Promise<BranchOutcome>;
  };
  /**
   * A space's maintenance, one environment at a time: where each stands, begun — refused unless the version the
   * environment serves has its maintenance page (`spaceMaintenanceRefusal`) — and ended, each held to the deployment's
   * rules (who may publish). When omitted, the MCP offers no `plitzi_maintenance`.
   */
  maintenance?: {
    status: (spaceId: number) => Promise<SpaceMaintenanceStatus[]>;
    begin: (
      spaceId: number,
      asked: { environment: Environment; message?: string; until?: string },
      write: SSRWriteContext
    ) => Promise<SpaceMaintenanceOutcome>;
    end: (spaceId: number, environment: Environment, write: SSRWriteContext) => Promise<SpaceMaintenanceOutcome>;
  };
  /**
   * A space's reviews, for an agent: read — where each stands, who said what, what it waits for — and asked for, of a
   * snapshot or of a branch at its latest change, for the member the agent acts for. Never a verdict: approving is a
   * person's. When omitted, the MCP offers no `plitzi_reviews`.
   */
  reviews?: {
    list: (spaceId: number, query: { place?: WorkingPlace; status?: ReviewStatus }) => Promise<VersionReview[]>;
    request: (
      spaceId: number,
      asked: { place: WorkingPlace; revision?: number; reviewers?: string[]; note?: string },
      write: SSRWriteContext
    ) => Promise<ReviewRequestOutcome>;
  };
  /**
   * A space's deliveries, for an agent: the versions marked delivered, and a snapshot's notes — read, and written for
   * whoever marks it delivered, which stays a person's. When omitted, the MCP offers no `plitzi_deliveries`.
   */
  deliveries?: {
    list: (spaceId: number) => Promise<SpaceDelivery[]>;
    notes: (spaceId: number, version: { environment: string; revision: number }) => Promise<DeliveryNotes>;
    write: (
      spaceId: number,
      asked: { environment: string; revision: number; notes: string },
      write: SSRWriteContext
    ) => Promise<DeliveryNotesOutcome>;
  };
  /**
   * A space's decisions, for an agent: notes of what was decided and why, kept with the space for whoever comes to it
   * later — read, and written (a new one, or one changed by its `id`) for the person it acts for. Removing one stays a
   * person's. When omitted, the MCP offers no `plitzi_decisions`.
   */
  decisions?: {
    list: (spaceId: number) => Promise<DecisionNote[]>;
    write: (
      spaceId: number,
      asked: { id?: string; title: string; body: string; about?: { pageId?: string; elementId?: string } },
      write: SSRWriteContext
    ) => Promise<DecisionWriteOutcome>;
  };
  releases?: {
    domains: (spaceId: number) => Promise<SpaceDomainRelease[]>;
    history: (spaceId: number, domain: string) => Promise<SpaceReleases>;
    /** `despiteTests`: why it is published with the space's tests not passing on it. */
    publish: (
      spaceId: number,
      asked: {
        domain: string;
        environment: Environment;
        revision?: number;
        deploy?: boolean;
        despiteTests?: string;
      },
      write: SSRWriteContext
    ) => Promise<SpaceReleaseOutcome>;
    rollback: (
      spaceId: number,
      asked: { domain: string; to?: { environment: Environment; revision: number } },
      write: SSRWriteContext
    ) => Promise<SpaceReleaseOutcome>;
  };
};

/** What a deployment records of the traffic it serves (`adapters.metering`): what it spends, and what pages refused. */
export type MeteringAdapter = {
  /**
   * One billable server request. This is where a deployment meters usage, because these are the moments it
   * actually spends bandwidth on a visitor and the ones a visitor cannot reach around: the browser is told
   * what happened, never asked. Each runs before its cache is consulted, so a cached response still counts.
   *
   * What comes back shapes the response — hold the request back, hand the browser its reporting channel — and
   * a deployment that meters nothing simply omits the adapter. Never throw from here: a metering outage must
   * not take a site down, so failures should degrade to "served, uncounted".
   */
  meter?: (event: SSRMeterEvent) => Promise<SSRMeterDecision | undefined>;
  /**
   * What a page's Content-Security-Policy refused, or would have refused while it only reports — for the space the report's host
   * serves, never one the report names (anyone may post one). Said once per space and violation in a while, not on
   * every page a visitor opens (`cspReportStage`). Where a deployment keeps them to show the space's owner what turning
   * the policy on would stop; it says nothing back, and a failure here loses that report alone.
   */
  cspReport?: (report: SSRCspReport) => Promise<void>;
};

/**
 * Who a request is, as the server answers it — made from a deployment's people (`adapters.users`), never given: a page
 * server reads it as `adapters.identity`, and `createServer` refuses one handed to it.
 */
export type IdentityAdapter = {
  /**
   * Who this request carries, if anyone. The adapter reads the credential and resolves it; the cookie it arrived in
   * was written by the server, from {@link SSRAuthCookie}.
   *
   * `res` is the response this request is answered with, when there is one: a session cookie the identity finds over
   * for good — revoked, ended, never a token at all — is cleared on it, the readable hint with it. Left in place, the
   * hint tells the browser it still holds a session, the browser restores the token it kept, and a page for signed-out
   * visitors sends it on to one that sends it straight back, for ever.
   */
  getUser?: (req: SSRRequest, res?: SSRResponseHelpers) => Promise<SSRUser | undefined>;
  /** Revoke whatever session this request carries, at the source. The cookies are the server's to clear. */
  endSession?: (req: SSRRequest) => Promise<void>;
  /**
   * Sign the person this request carries out on every device: `site`, of the sessions signed in on this request's host
   * (a space's own — its visitors' sign-out everywhere); `all`, of every session of the account. Answers whether one was
   * carried: nobody signed in has nothing to end. The cookies are the server's to clear.
   */
  endSessions?: (req: SSRRequest, scope: SessionScope) => Promise<boolean>;
  /**
   * Turn a credential the browser obtained from an identity provider into a session here — see the exchange stage.
   * Everything that decides whether it is any good lives in this adapter, because only the deployment knows:
   *
   * - which providers it trusts, and which one the space in question actually signs people in with;
   * - that the token was minted for **this** application. Anyone who has signed into any other site with the same
   *   provider holds a valid token for that user, so accepting one merely because the provider recognises it lets
   *   that site sign in here as them. A provider that cannot prove it must be refused outright.
   */
  exchangeCredential?: (
    provider: string,
    token: string,
    req: SSRRequest
  ) => Promise<
    { ok: true; session: SSRSession; user?: SSRUser } | { ok: false; error: string; status?: number; reason?: string }
  >;
};

/**
 * What a server reads from outside it, one adapter per subject: the space (`space`), what agents write of its draft
 * (`authoring`), what is recorded of the traffic (`metering`), and who a request is (`identity`, the server's own).
 */
export type SSRAdapters = {
  space?: SpaceAdapter;
  authoring?: AuthoringAdapter;
  metering?: MeteringAdapter;
  identity?: IdentityAdapter;
};

/** One thing a page's Content-Security-Policy refused, or would refuse, as the browser reported it. */
export type SSRCspReport = {
  spaceId: number;
  environment: Environment;
  /** The page it was on, without its query. */
  page: string;
  /** What was refused: a URL, `inline`, `eval`, `trusted-types-sink`… as the browser names it. */
  blocked: string;
  /** The directive that refused it: `script-src-elem`, `require-trusted-types-for`… */
  directive: string;
  /** Where it was written, `file:line`, when the browser says. */
  source: string;
  /** The first characters of an inline script or a sink's value, when the browser says. */
  sample: string;
  /** `report` while the policy only reports; `enforce` once it refused it. */
  disposition: 'report' | 'enforce';
};

/**
 * Which area of server work is being metered. One name per area, because that is the unit a deployment prices
 * — a full page render does not cost what a partial data refresh costs, and both are cheaper when a cache
 * answered them than when the origin did.
 */
export type MeteredKind =
  | 'page_view'
  | 'rsc_query'
  /** Reserved: nothing emits this yet. Server actions are not implemented — the area exists so wiring them
   *  later is a call site, not a schema change. */
  | 'server_action';

/** The request being metered, for {@link MeteringAdapter.meter}. */
export interface SSRMeterEvent {
  kind: MeteredKind;
  /**
   * Whether a cache answered this instead of the origin. Reported rather than inferred: only the handler knows,
   * it is the same fact the response puts on the wire as `X-Cache: HIT`, and what it is worth is the
   * deployment's to decide — an area may price a hit lower, or not distinguish one at all.
   */
  cached: boolean;
  req: SSRRequest;
  spaceId: number;
  environment: Environment;
  revision: number;
}

/** What the deployment decided about this request. */
export type SSRMeterDecision = {
  /** This space is over what its plan includes and is still served: the render tells its visitors so. One the
   *  deployment stops serving is `unavailable` instead. */
  degrade?: boolean;
  /**
   * The deployment's "Made with Plitzi" badge on this render — its attribution, on a plan that does not remove it —
   * and where it leads: the deployment's own addresses, its report page naming the page reported.
   */
  badge?: BadgeLinks;
  /**
   * This space has nearly spent its plan's allowance and the render should say so, calmly — before `degrade` would. The
   * deployment decides where: Plitzi says it on the shared domain, where the visitor is the one who might tell the owner.
   */
  quotaNear?: boolean;
  /**
   * This page is sent `X-Robots-Tag: noindex`: an address the deployment does not mean to host a site on — a free
   * sub-domain — kept out of search results, where an abused one would do the most harm.
   */
  noindex?: boolean;
  /**
   * The deployment does not serve this request right now, and these are the words its visitor reads instead: a page is
   * answered 503, never rendered, cached or indexed, and a data refresh 503 with them as its error — a site that used
   * what its plan includes, or one whose owner has not confirmed their email.
   */
  unavailable?: string;
  /** Client reporting channel, injected into the page bootstrap. Omitted → the page reports nothing. Only a
   *  page render has anywhere to put it; the other kinds answer data, not a document. */
  analytics?: AnalyticsConfig;
};

/** What a server that RENDERS PAGES must answer: the two adapters every page request goes through, on top of the
 *  optional rest. Stated as its own type rather than by making them required for everyone, because "required" is
 *  a property of the surface being served and not of the adapter set — a dedicated MCP server has no page request
 *  to resolve, and the old shape made it hand over two adapters nothing would ever call. */
export type SSRPageAdapters = SSRAdapters & {
  space: SpaceAdapter & Required<Pick<SpaceAdapter, 'document' | 'resolve'>>;
};

/**
 * Everything an RSC read is given: which space and revision, who is asking, and which elements want data.
 *
 * One object rather than six positional parameters, because the reason to add to it is exactly the reason the
 * positional form failed — `loadOfflineData` is a seventh thing to know, and nobody should have to count commas to
 * reach it, nor rewrite their adapter when an eighth arrives.
 */
export interface SSRRscContext {
  req: SSRRequest;
  spaceId: number;
  environment: Environment;
  revision: number;
  /** Whoever the request carries, already resolved. */
  user?: SSRUser;
  /**
   * On a partial refresh, the only element ids that want data — a deferred one (`definition.defer`) is only ever asked
   * this way. Absent means what the page waits for: every server element of it but the deferred
   * (`awaitedServerElements`). An answer for a deferred one anyway is harmless: the browser then has it and asks nothing.
   */
  ids?: string[];
  /**
   * The space itself, read at most once per request however many times this is called.
   *
   * It is here because an adapter almost always needs the schema (to know which elements are server-rendered, or
   * whether RSC is on at all) and the server is already loading it for the page — in parallel with this very call.
   * Without a shared handle every deployment fetched it a second time, or wrote its own in-flight dedup to avoid
   * doing so. Awaiting this joins the read already under way; it never starts a second one.
   */
  loadOfflineData: () => Promise<OfflineDataRaw | undefined>;
  /**
   * What the layers above the space decide about its flags for this request: the server's own and, on a page allowed
   * to debug, a tester's. An element gated off by a flag is not resolved — `resolveRscData` resolves the flags
   * against the page it matched and skips it — so a feature that is off puts nothing in the payload.
   */
  flagOverrides?: FlagOverrides;
  /**
   * Aborted when whoever asked stops waiting — a browser that hung up, a refresh superseded by a newer one, a STOP — so
   * what it asked for stops being worked on, here and in the runs it started.
   */
  signal?: AbortSignal;
}
