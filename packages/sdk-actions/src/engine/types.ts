import type { SliceRunRecord } from './jobs/sliceRecord';
import type { RouteRunRecord } from '../functions/routes';
import type { ActionEmailSender } from './runtime/email';
import type { SpaceSigning } from './runtime/signing';
import type { FunctionsConfig } from '../functions/config';
import type { ActionJobsConfig, EngineAdapters, EngineConfig } from '../types';
import type { ProjectDataLookup } from '@plitzi/sdk-kernel/data';
import type { RevisionResolver } from '@plitzi/sdk-kernel/deployment';
import type { SpaceDataChange } from '@plitzi/sdk-kernel/engine';
import type { OutboundOptions } from '@plitzi/sdk-kernel/outbound';
import type { RedisConnection } from '@plitzi/sdk-kernel/redis';
import type {
  ActionEmailConfig,
  Job,
  ActionEntry,
  ActionLimits,
  ActionRejectRecord,
  ActionRunRecord,
  ActionRunLimit,
  ActionRunStatus,
  ActionRunStep,
  ActionTriggerType,
  ConnectorManifest,
  Environment,
  FunctionJobManifest,
  FunctionJobView,
  InteractionCallbackParam,
  InteractionNode,
  InteractionNodeStatus,
  RunTenant,
  RunUser,
  Schema,
  SpaceMaintenance,
  SpaceRevision
} from '@plitzi/sdk-shared';
import type { ActionKvStore } from '@plitzi/sdk-shared/functions';
import type { LaterAnswer, LaterRequest } from '@plitzi/sdk-shared/functions';
import type { FunctionJobs, FunctionPresence, FunctionVisitor } from '@plitzi/sdk-shared/functions';
import type { SpaceFunctions } from '@plitzi/sdk-shared/functions';
import type {
  TenantBilling,
  TenantDomainView,
  TenantsContract,
  TenantStatus,
  TenantSuspension
} from '@plitzi/sdk-shared/tenants';

/** How a deployment runs what a clock starts: the one in `@plitzi/sdk-actions/types`. */
export type { ActionJobsConfig };

/** Resolved secret material, as the connector engine already models it. */
export type ActionCredential = Record<string, string>;

/**
 * A connector with its secret already resolved.
 *
 * Handed over as one thing because the engine needs both, and a task holding only the manifest would have to go
 * looking for the credential itself — which is exactly the lookup that must not be open to a task. Authorizing
 * the connector authorizes the credential it names: that is what the `/_action` write endpoint has always done.
 */
export type ResolvedConnector = {
  manifest: ConnectorManifest;
  credential?: ActionCredential;
};

/**
 * A connection to a database that is NOT this deployment's.
 *
 * Registered by the deployment, one per engine it supports, and reached only through a credential the space
 * declared — which is the whole security position of `db.query`: a flow queries a database its owner configured,
 * never the one holding other tenants' spaces.
 *
 * `params` are BOUND, never interpolated. The task refuses a statement containing a template for exactly that
 * reason, and a driver that pastes them into the SQL itself would undo the rule from the other end.
 */
export type ActionDbDriver = {
  /** Engine name a credential names, e.g. `mysql`, `postgres`. */
  engine: string;
  query: (dsn: string, sql: string, params: unknown[], signal: AbortSignal) => Promise<unknown[]>;
};

/**
 * Where a deployment keeps the `kv` tasks' data — Redis, Memcached, a table, whatever it already runs.
 *
 * Deliberately the DUMBEST possible surface: six operations over strings, with no rule to obey. Everything that
 * decides how a counter behaves — the key prefixing, the JSON round trip, and the one rule a rate limit lives or
 * dies by — is `createKvStore`'s, above this. An adapter that had to remember "extend the TTL only when the
 * counter did not exist" would be an adapter each deployment gets to write that rule wrongly in.
 *
 * Making it a seam at all is what keeps rate limiting and idempotency across replicas a deployment's decision
 * rather than a silent no-op: the in-process default counts only its own replica, and honestly says so.
 *
 * What it holds is working state — counters, claims, a run's progress, a short-lived value — never a space's records:
 * a deployment may lose it whole (a cache restarted empty, a key evicted), and nothing may break when it does.
 * Bookings, orders, what a person saved go to a database the space reaches (a connector, `db.query`).
 */
export type ActionKvAdapter = {
  /** The stored string, or undefined when the key is absent OR has expired. */
  get: (key: string) => Promise<string | undefined>;
  set: (key: string, value: string, ttlSeconds?: number) => Promise<void>;
  delete: (key: string) => Promise<void>;
  /**
   * Adds to a counter and answers the NEW total, in ONE atomic step — this is what get-then-set cannot be. A counter
   * it creates (absent, or past its lifetime) is given `ttlSeconds` in that same step, and a live one keeps its own —
   * or, holding none, takes `ttlSeconds`. Never a separate step after: a store that failed the second one kept the
   * counter for good (a Redis that timed out between `INCRBY` and `EXPIRE` did).
   */
  increment: (key: string, amount: number, ttlSeconds?: number) => Promise<number>;
  /**
   * Writes `next` only if the key still holds `expected` — or, with `expected` undefined, only if it holds nothing (a
   * key past its lifetime holds nothing). Answers whether it wrote. Must be atomic: it is what lets two writers
   * read, change and write the same value without one of them silently undoing the other.
   */
  swap: (key: string, expected: string | undefined, next: string, ttlSeconds?: number) => Promise<boolean>;
  /**
   * Settles once the store answers again, for one that knows: a run waiting for it goes on at once. Without it the store
   * is asked again a few times, further apart each time.
   */
  back?: () => Promise<void>;
};

/** Re-exported so the module's files import one place. One type for actions and connectors: it is one concept. */
export type { SpaceRevision } from '@plitzi/sdk-shared';

/** A tenant as its store keeps it: the brand's values as saved, its personal ones already opened. */
export type ActionTenantRecord = {
  /**
   * Its own for good: never given to another tenant, even once this one is gone. Its data — `kv`, lists, jobs, realtime
   * topics, sealed values — is kept under it, so a store that gives an id out again (a counter kept in memory, an
   * autoincrement a database reuses) hands the new tenant the old one's bookings and clients. A UUID is safe.
   */
  id: string;
  slug: string;
  name: string;
  status: TenantStatus;
  brand: Readonly<Record<string, unknown>>;
  /** The plan it was given (`settings.tenants.plans`); none, the contract's default. */
  plan: string | null;
  /** Which of its secrets it keeps — their names, never their values. */
  secrets: readonly string[];
  domains: TenantDomainView[];
  /**
   * The sites that may put its pages in an iframe — its own website embedding its booking (`tenant.setEmbedSites`) —
   * each an origin (`https://lolanails.example`).
   */
  embedSites: readonly string[];
  /** Its subscription to a priced plan (`tenant.planConfirm`), as its provider last said; none when it pays for none. */
  billing: TenantBilling | null;
  /** Why it is suspended, while it is; none otherwise. */
  suspension: TenantSuspension | null;
};

/**
 * Where a deployment keeps a space's tenants, for the `tenant.*` tasks. Who may do what, and what a
 * value must be, is the tasks' — a store keeps what it is handed, seals the brand's `personal` fields, and renews the
 * tenant's version on every change, so the pages kept under the old one are never served again.
 */
/**
 * The tenants of one environment of a space: each environment keeps its own — a tenant made in staging is never
 * production's, nor are its people or its data.
 */
export type TenantScope = { spaceId: number; environment: Environment };

export type ActionTenantStore = {
  /**
   * A new tenant in `status`, its first account given `role` in it — or `'taken'` when the slug is another tenant's. A
   * route the space or the server answers itself (`/orders`, `/auth`) is refused before a store is asked
   * (`routeSegmentsOf`); a store refuses what its own rules forbid with an `ActionRefusal`.
   */
  create: (
    scope: TenantScope,
    tenant: { slug: string; name: string; status: TenantStatus },
    owner: { accountId: string | number; role: string }
  ) => Promise<ActionTenantRecord | 'taken'>;
  get: (scope: TenantScope, tenantId: string) => Promise<ActionTenantRecord | undefined>;
  /** A tenant named by its slug — as the space's people name one — or nothing when there is none. */
  find: (scope: TenantScope, slug: string) => Promise<ActionTenantRecord | undefined>;
  /** A page of the tenants, by slug — those in `status` alone when it is given; `next` is where the following starts. */
  list: (
    scope: TenantScope,
    page: { after?: string; limit: number; status?: TenantStatus }
  ) => Promise<{ tenants: ActionTenantRecord[]; next?: string }>;
  /**
   * A tenant, named by its slug, in another status: taken, rejected, suspended — with why — or served again; the
   * suspension is kept with it while it is suspended, and dropped with any other status. Nothing when it is gone.
   */
  setStatus: (
    scope: TenantScope,
    slug: string,
    status: TenantStatus,
    suspension: TenantSuspension | null
  ) => Promise<ActionTenantRecord | undefined>;
  /** What a tenant brands — `tenant.setBrand`. Absent, a tenant's brand is what the store answers, unchanged here. */
  brand?: {
    /** Writes the checked change — `null` drops a value back to the field's default — sealing the `personal` fields. */
    setBrand: (
      scope: TenantScope,
      tenantId: string,
      change: Readonly<Record<string, string | null>>,
      personal: readonly string[]
    ) => Promise<ActionTenantRecord>;
  };
  /** The plans a tenant is on and pays for — `tenant.setPlan` and the `tenant.plan*` tasks. */
  plans?: {
    /** A tenant, named by its slug, on another plan — `null`, the default. Nothing when it is gone. */
    setPlan: (scope: TenantScope, slug: string, plan: string | null) => Promise<ActionTenantRecord | undefined>;
    /**
     * A tenant's plan and its subscription to it, at once — so the two never disagree: the plan a provider says it
     * paid for, or `null` and no subscription when it stopped paying. Nothing when the tenant is gone.
     */
    setSubscription: (
      scope: TenantScope,
      tenantId: string,
      plan: string | null,
      billing: TenantBilling | null
    ) => Promise<ActionTenantRecord | undefined>;
  };
  /** A tenant's own secrets — `tenant.setSecrets`, and a step whose credential is `tenant`. */
  secrets?: {
    /** Seals the secrets given — `null` drops one — and keeps the rest as they are. */
    setSecrets: (
      scope: TenantScope,
      tenantId: string,
      change: Readonly<Record<string, string | null>>
    ) => Promise<ActionTenantRecord>;
    /** A tenant's secrets, opened: what a step that names the tenant as its credential reads, and nothing else does. */
    secrets: (scope: TenantScope, tenantId: string) => Promise<Record<string, string>>;
  };
  /** The accounts holding a role in a tenant, for the platform's tasks to write to (`tenant.notify`). */
  people?: {
    /** Their address, opened, and the role. */
    list: (scope: TenantScope, tenantId: string) => Promise<TenantPerson[]>;
  };
  /** A role waiting for an address — `tenant.invite`. */
  invites?: {
    /** A role in the tenant waiting for the address, claimed by the first verified account with it. */
    invite: (scope: TenantScope, tenantId: string, email: string, role: string) => Promise<void>;
  };
  /** A tenant's own domains — `tenant.addDomain`. */
  domains?: {
    /** A domain for the tenant and the records that prove and route it — or `'taken'` when it is anybody else's. */
    addDomain: (scope: TenantScope, tenantId: string, domain: string) => Promise<TenantDomainView | 'taken'>;
  };
  /** The sites that may frame a tenant's pages — `tenant.setEmbedSites`. */
  embedding?: {
    /** All of them — `[]` none — renewing its version; nothing when it is gone. */
    setEmbedSites: (
      scope: TenantScope,
      tenantId: string,
      sites: readonly string[]
    ) => Promise<ActionTenantRecord | undefined>;
  };
};

/** An account of a tenant's: where it is written to, and the role it holds there. */
export type TenantPerson = { email: string; role: string };

/** The tenant store as a task holds it: the run's space and revision already bound. */
export type ActionTenants = {
  contract: () => Promise<TenantsContract | undefined>;
  create: (
    tenant: { slug: string; name: string; status: TenantStatus },
    owner: { accountId: string | number; role: string }
  ) => Promise<ActionTenantRecord | 'taken'>;
  get: (tenantId: string) => Promise<ActionTenantRecord | undefined>;
  find: (slug: string) => Promise<ActionTenantRecord | undefined>;
  list: (page: {
    after?: string;
    limit: number;
    status?: TenantStatus;
  }) => Promise<{ tenants: ActionTenantRecord[]; next?: string }>;
  setBrand: (
    tenantId: string,
    change: Readonly<Record<string, string | null>>,
    personal: readonly string[]
  ) => Promise<ActionTenantRecord>;
  setStatus: (
    slug: string,
    status: TenantStatus,
    suspension: TenantSuspension | null
  ) => Promise<ActionTenantRecord | undefined>;
  setPlan: (slug: string, plan: string | null) => Promise<ActionTenantRecord | undefined>;
  setSecrets: (tenantId: string, change: Readonly<Record<string, string | null>>) => Promise<ActionTenantRecord>;
  secrets: (tenantId: string) => Promise<Record<string, string>>;
  setSubscription: (
    tenantId: string,
    plan: string | null,
    billing: TenantBilling | null
  ) => Promise<ActionTenantRecord | undefined>;
  invite: (tenantId: string, email: string, role: string) => Promise<void>;
  addDomain: (tenantId: string, domain: string) => Promise<TenantDomainView | 'taken'>;
  setEmbedSites: (tenantId: string, sites: readonly string[]) => Promise<ActionTenantRecord | undefined>;
  /** Who holds a role in it, at which address — none (`undefined`) where the store keeps no people (`people`). */
  people: (tenantId: string) => Promise<TenantPerson[] | undefined>;
};

/**
 * How the server reaches a space's actions. Structurally identical in spirit to `ConnectorLookups`: the module
 * never learns where a deployment stores anything.
 */
export type ActionLookups = {
  getAction: (spaceId: number, actionId: string, at?: SpaceRevision) => Promise<ActionEntry | undefined>;
  /**
   * Whether an environment of the space is under maintenance (`space.maintenance`): asked before every run, which is
   * refused (`maintenance`); its jobs wait, handed back untouched, and its schedules skip their fires until it is over.
   */
  getMaintenance?: (spaceId: number, environment: Environment) => Promise<SpaceMaintenance | undefined>;
  /** Only the builder's catalog, the MCP and the scheduler need the list; a page call never asks for it. */
  listActions?: (spaceId: number, at?: SpaceRevision) => Promise<ActionEntry[]>;
  /**
   * Which spaces have something scheduled, for the periodic reconcile.
   *
   * Optional, and a safety net rather than the mechanism: a deployment keeps the schedule rows current by calling
   * `reconcile` whenever a space's actions change, and this is what catches the write that did not happen — a
   * restore from backup, a row edited by hand, a deploy that missed a save. Absent, nothing reconciles on a timer
   * and the rows are exactly as correct as the calls that wrote them.
   */
  listScheduledSpaces?: () => Promise<number[]>;
  /** A credential a run's step names, of a kind an action may read (`CREDENTIAL_KINDS.action`). */
  getCredential?: (spaceId: number, identifier: string) => Promise<ActionCredential | undefined>;
  /**
   * A connector's own credential, of a kind a connector may read (`CREDENTIAL_KINDS.connector`): what a run reaching a
   * connector (`ctx.connector`) is given, read as the connector's, never as the run's.
   */
  getConnectorCredential?: (spaceId: number, identifier: string) => Promise<ActionCredential | undefined>;
  getConnector?: (spaceId: number, connectorId: string, at?: SpaceRevision) => Promise<ConnectorManifest | undefined>;
  /**
   * The space's own functions as of that revision — the bundle and what it declared when saved, run by the deployment's
   * sandbox (`functions.runner`), or by the space's own runtime when it answers one with a `runner` of its own. Only
   * asked when a run names a task the deployment does not have, or a request a path under `/fn/`.
   */
  getFunctions?: (spaceId: number, at?: SpaceRevision) => Promise<SpaceFunctions | undefined>;
  /**
   * The server halves of the plugins the space uses, as of that revision, by plugin type — each built and checked as a
   * plugin's (`prepareFunctions` with its `scope`) and run in the same sandbox as the space's own, with a plugin's
   * narrower `ctx`. Asked like `getFunctions`: for a task the deployment does not have, or a path under
   * `/fn/plugins/<type>/`.
   */
  getPluginFunctions?: (spaceId: number, at?: SpaceRevision) => Promise<Record<string, SpaceFunctions> | undefined>;
  /**
   * The space's own data as of that revision: its files' text by path (`products.json`), for a provider resolved on the
   * server whose `query` is `/data/<file>` and for a function's `ctx.data` — the platform's `dataDir`, and what a
   * self-hosted server derives from its own when it is given none. Absent, neither reads anything here.
   */
  getData?: ProjectDataLookup;
  /**
   * The feature flags the space declares as of that revision, for a flow that reads `{{ flags.<name> }}`. Only asked
   * for a run whose document names `flags` at all. Absent, such a flow sees no flags — and the server says so.
   */
  getFlags?: (spaceId: number, at?: SpaceRevision) => Promise<Schema['flags']>;
  /**
   * Which revision a read at `at` is answered from (`revisionResolverOf`, `@plitzi/sdk-kernel/deployment`): what the
   * tenants' contract is read at, as every member of the space is. Absent, `at` as it is.
   */
  revisionOf?: RevisionResolver;
  /**
   * The space's `settings.tenants` at that revision — none, and the space serves no tenants: read off its document
   * (`space.document`), so no store has to say what only the space declares.
   */
  getTenantsContract?: (spaceId: number, at: SpaceRevision) => Promise<TenantsContract | undefined>;
  /**
   * The first segment of every address the space answers itself at that revision — its pages', and the server's own
   * (`routeSegmentsOf`): what no tenant reached by its path may be named, read off the same document.
   */
  getRouteSegments?: (spaceId: number, at: SpaceRevision) => Promise<Set<string>>;
};

/**
 * The only door a task has to the outside world.
 *
 * `credential` and `connector` answer solely for identifiers the running document declared, so a task cannot reach
 * a secret the action did not ask for — the check lives here rather than in each task, where it would be optional.
 * `fetch` is the run's own: abort-wired and counted against the request budget.
 */
export type ActionTaskContext = {
  runId: string;
  spaceId: number;
  environment: Environment;
  trigger: ActionTriggerType;
  /** Who is asking, as the session named them — or, for a job's slice, who started it. Never the session itself. */
  user?: RunUser;
  /** The tenant the run is for (`ActionRunRequest.tenant`): what `kv` and the realtime topics are already scoped to. */
  tenant?: RunTenant;
  /** The space's tenants, for the `tenant.*` tasks — absent where the deployment keeps none. */
  tenants?: ActionTenants;
  /**
   * Who is asking, as the transport identified them: `user:<id>` for a session, `ip:<address>` for everyone else,
   * and `render` or `schedule` for the runs no visitor started.
   *
   * A task that must happen once per PERSON has nothing else to key on — a `public` action has no session, and an
   * identifier the caller sent is not an identity. Coarse by construction, since a shared address is one caller,
   * and personal data when it is one: a task that stores it is storing that.
   */
  callerId: string;
  signal: AbortSignal;
  /**
   * Tells the run it waited this long for the platform's capacity — a runner's queue, a turn at its CPU — which is not the
   * run's to spend: its time limit moves by it. Absent where nothing is timed (a function's route keeps its own).
   */
  waited?: (ms: number) => void;
  /**
   * The flow scope as the current node sees it: `input`, every previous node's result by id, `user`, and the
   * credentials the document declared. Read-only, and present because a `rawParams` task has to render templates
   * against something.
   */
  scope: Readonly<Record<string, unknown>>;
  credential: (identifier: string) => Promise<ActionCredential | undefined>;
  connector: (connectorId: string) => Promise<ResolvedConnector | undefined>;
  fetch: typeof fetch;
  /**
   * What an authored request may reach from here, handed to `fetchOutbound` with every one: the deployment's own
   * origins on its network (`outbound.privateOrigins`) and nothing else private. Absent, nothing private.
   */
  outbound?: OutboundOptions;
  /** Key/value storage, namespaced to this space by the runner — a key one space writes is a key only it reads. */
  kv: ActionKvStore;
  /**
   * The space's own storage in the run's environment, under no tenant — for the platform's tasks alone, never handed to
   * a space's code: what a tenant's page writes for the space's people to read (its reports), which the tenant's `kv`
   * would keep from them.
   */
  spaceKv?: ActionKvStore;
  /** The database engines this deployment registered, for the `db.query` task. */
  dbDrivers: ActionDbDriver[];
  /** How `email.send` reaches a space's SMTP server, under the deployment's limits. */
  email: ActionEmailSender;
  /** Pushes a `data` frame to a streaming caller. A no-op when nobody negotiated a stream. */
  emit: (chunk: unknown) => void;
  /**
   * A line for whoever reads the run: kept on the step that said it (`logs`), redacted like the rest of it, and shown
   * wherever the run is — the builder's Try, the run history.
   */
  log: (line: string) => void;
  /**
   * Publishes on one of this space's realtime channels, as the server — `undefined` when the server has none. What
   * the `realtime.publish` task sends through.
   */
  publish?: (topic: string, type: string, data: unknown) => Promise<void>;
  /** Who is on a topic of a `presence: true` channel of this space, on every replica — `undefined` with no channels. */
  presence?: (topic: string) => Promise<FunctionPresence>;
  /** One person of the space, public fields alone — `undefined` when the server tells no visitor apart. */
  visitor?: (who: string | number) => Promise<FunctionVisitor | undefined>;
  /**
   * A grant for one topic of a `grant: true` channel of this space — what `realtime.grant` hands the page, once the
   * flow has decided the visitor may be there. `undefined` when the server has no realtime channels.
   */
  grant?: (topic: string, ttlSeconds?: number) => Promise<string>;
  /** Revokes `grant` for `topic` — or every grant for it, naming none — and lets go whoever is on it with one. */
  revoke?: (topic: string, grant?: string) => Promise<void>;
  /**
   * Starts one of this space's actions in so many seconds, by its `later` trigger (`jobs/later.ts`) — `undefined` when
   * the server runs no jobs. What `flow.later` and a function's `ctx.later` go through.
   */
  later?: (request: LaterRequest) => Promise<LaterAnswer>;
  /**
   * Starts one of the space's actions later in the given tenant rather than the run's — for the platform's tasks
   * alone, never a space's code: a tenant's hook (`settings.tenants.hooks`) runs in the tenant it is about, whichever
   * run set it.
   */
  laterIn?: (tenant: RunTenant, request: LaterRequest) => Promise<LaterAnswer>;
  /** Drops the runs waiting under `key`, and answers how many. */
  cancelLater?: (key: string) => Promise<number>;
  /**
   * The space's jobs, for code over the jobs it declares (`functions/jobs.ts`) — `undefined` when the server runs no
   * jobs. What a function's `ctx.jobs` goes through.
   */
  jobs?: (declared: Readonly<Record<string, FunctionJobManifest>>) => FunctionJobs;
  /** Signs with the space's own key (`ActionsConfig.signingSecret`) — `undefined` when the deployment gave none. */
  sign?: SpaceSigning['sign'];
  verify?: SpaceSigning['verify'];
  /** Encrypts what the platform keeps for the space and its code must not read — `undefined` with no signingSecret. */
  seal?: SpaceSigning['seal'];
  open?: SpaceSigning['open'];
  /**
   * The public origin of the request that started the run (`https://shop.example.com`), as the server resolved it —
   * where a visitor is sent back to (after an OAuth consent). `undefined` for a run no request started: a schedule, a
   * job.
   */
  origin?: string;
  /** Where OAuth providers send a visitor back, when the deployment fixed it (`functions.oauth.callbackOrigin`). */
  oauthCallbackOrigin?: string;
  /**
   * One file of the space's data (`products.json`), parsed, as of the run's revision — read-only, and refused when
   * the deployment keeps no data (`adapters.space.data`, or `dataDir`). One lookup per run, whichever step reads it.
   */
  data: (file: string) => Promise<unknown>;
};

/** How the actions module reaches the server's realtime channels. Set by `createServer`, never by a deployment. */
export type ActionRealtime = {
  publish: (
    space: { spaceId: number; environment: string },
    topic: string,
    type: string,
    data: unknown
  ) => Promise<void>;
  grant: (space: { spaceId: number; environment: string }, topic: string, ttlSeconds?: number) => Promise<string>;
  revoke: (space: { spaceId: number; environment: string }, topic: string, grant?: string) => Promise<void>;
  presence?: (space: { spaceId: number; environment: string }, topic: string) => Promise<FunctionPresence>;
  /** Says a job of the space's functions as it is now, on its own topic (`$job:<id>`), kept for a page that joins. */
  publishJob?: (space: { spaceId: number; environment: string }, jobId: string, view: FunctionJobView) => Promise<void>;
  /** Hands the realtime the way to a job, for the door of its topic: who started it, and who its `watch` lets in. */
  watchJobs?: (lookup: (spaceId: number, jobId: string) => Promise<Job | undefined>) => void;
};

/**
 * One step a server action can take.
 *
 * `params` is the same `InteractionCallbackParam` map the builder's WorkflowNode already renders, which is what
 * lets a deployment's own task appear in its editor without a single change there.
 */
export type ActionTask<T extends Record<string, unknown> = Record<string, unknown>> = {
  /** Addressed in a node as `<namespace>.<action>`. */
  namespace: string;
  action: string;
  title: string;
  description?: string;
  params: Record<keyof T, InteractionCallbackParam<T>>;
  /**
   * Receive params BEFORE twig resolution. Only for a task whose whole job is to render a template — resolving
   * first would consume the very tokens it exists to interpret. The client engine special-cases `twigTemplate` by
   * name for this; a flag is the same rule without the name check.
   */
  rawParams?: boolean;
  run: (params: T, ctx: ActionTaskContext) => unknown;
};

/** A task with its addressable name resolved, as the registry stores and lists it. */
/**
 * Whose task it is: the deployment's — shipped with the server, or its own native functions — or the space's, from the
 * functions it saved. The run treats both alike; an editor lists them apart, as the platform's steps and the space's own.
 */
/** Whose step it is: the deployment's, the space's own functions', or the server half of a plugin the space uses. */
export type ActionTaskOrigin = 'deployment' | 'space' | 'plugin';

export type RegisteredTask = ActionTask<Record<string, unknown>> & { name: string; origin: ActionTaskOrigin };

export type ActionTaskRegistry = {
  get: (name: string) => RegisteredTask | undefined;
  list: () => RegisteredTask[];
};

/** What a deployment hands to `createServer` under `actions`. Absent → the module is never constructed. */
export type ActionsConfig = {
  lookups: ActionLookups;
  /**
   * What the server's adapters give the engine besides the space's: another of a space's people, read by its functions
   * (`users.visitors`, `ctx.visitors.get`), and where its tenants are kept (`tenants.store`, the `tenant.*` tasks).
   */
  adapters?: EngineAdapters;
  /** The flags this deployment decides — the server's own `flags`, which a flow sees the way a page does. */
  flags?: EngineConfig['flags'];
  /** Code of the server's own, and the sandbox for the spaces' — see `FunctionsConfig`. */
  functions?: FunctionsConfig;
  /**
   * Ceilings a space's plan (`limitsFor`) and a per-action document may tighten but never exceed. A deployment that
   * sells more to some spaces than to others sets these to what its largest plan sells, and `limitsFor` to each.
   */
  limits?: ActionLimits;
  /**
   * What one run of that space's actions may spend — its plan's, each at most `limits`; an unset one is `limits`'. Read
   * on every run, so a deployment caches what it answers. Absent, every space gets `limits`.
   */
  limitsFor?: (spaceId: number) => Promise<ActionLimits | undefined>;
  /**
   * Whether that space may start a run now — its plan's allowance of runs for the period not spent — or why not, asked
   * before every run but a page's render (which its page view already pays for). A refusal is the run's, `quota`: a
   * call answered 402, a job set aside. Absent, every run may start.
   */
  admitRun?: (spaceId: number) => Promise<string | undefined>;
  /**
   * How many runs may be in flight at once. Counted per space and for the process as a whole.
   *
   * `memoryShare` is the share of this process's memory limit (its container's, else V8's heap limit) past which it
   * takes no new run, of either kind: 0.85 by default. A slot ceiling counts runs, not what they hold, and runs reading
   * large answers can fill a process long before its slots — refusing the next one (`over_capacity`, with a retry) is
   * what keeps the process alive for the runs already in it.
   */
  concurrency?: { perSpace?: number; perProcess?: number; renderPerProcess?: number; memoryShare?: number };
  /**
   * Where the `kv` tasks keep things. Omitted → the deployment's Redis (`redis`), else an in-process Map, which is
   * per-replica by definition.
   */
  kv?: ActionKvAdapter;
  /** The Redis the deployment's processes share: the `kv` when none is given (see `ServerBaseConfig.redis`). */
  redis?: RedisConnection;
  /**
   * Scheduled runs, and the durable queue they go through. See {@link ActionJobsConfig}.
   *
   * On by default wherever `lookups.listActions` is answerable, because a deployment that can list its actions can
   * schedule them and the old behaviour — a `schedule` trigger that silently did nothing unless the deployment
   * built a timer and a lock of its own — was a trigger the editor offered and the server did not honour. `false`
   * turns it off for a replica that must only serve pages.
   */
  jobs?: ActionJobsConfig | false;
  /** Inbound webhooks are public, so they are counted per caller per minute. Default 60. */
  rateLimit?: { webhookPerMinute?: number };
  /** The deployment's own origins on its network a flow's request may reach (`outbound.privateOrigins`), validated. */
  outbound?: OutboundOptions;
  /** Database engines this deployment lets a flow reach. Empty → the `db.query` task is not offered at all. */
  dbDrivers?: ActionDbDriver[];
  /** The limits on `email.send`: messages per space per day, and whether an SMTP host may be on a private network. */
  email?: ActionEmailConfig;
  /**
   * Called once per run that started, for a deployment that keeps a record.
   *
   * Best-effort by contract: it is awaited but never allowed to fail a run — a logging outage must not take an
   * action down, which is the same rule metering follows.
   */
  onRun?: (record: ActionRunRecord) => void | Promise<void>;
  /**
   * Called after every write a run makes to its space's own data (`kv`, the space's or its tenant's): what a page server
   * drops of that space's pages and answers. Not for a render's run — what a page shows is what it read, and a page that
   * counted its views would drop itself on every one. Never allowed to fail the run.
   */
  onDataChanged?: (change: SpaceDataChange) => void;
  /** Called once per request a space's route (`/fn/…`) answered or failed: what the process's stats count it by. */
  onRoute?: (record: RouteRunRecord) => void;
  /** Told how each slice of a function's job ended (`SliceRunRecord`): what the process's stats count. */
  onSlice?: (record: SliceRunRecord) => void;
  /**
   * Called once per request that was REFUSED before it became a run.
   *
   * Its own hook rather than a status on `onRun`, because the two answer different questions and a deployment
   * wants them in different places: runs are history, refusals are a fault report. Without it a webhook rejected
   * for a bad signature is invisible to everyone but whoever reads the process log — which is nobody, on the
   * afternoon the integration is being set up.
   *
   * Everything is reported, including the refusals that are somebody else retrying politely. Which of them are
   * worth keeping is a policy the deployment owns; the mechanism does not decide it by staying quiet.
   */
  onReject?: (record: ActionRejectRecord) => void | Promise<void>;
  /**
   * How long a COMPLETED run's answer may be replayed to a caller that asks for it again by the same key.
   *
   * Off by default, and it only ever applies to an explicit key — an `idempotencyKey` on the call, or the
   * delivery id a webhook sender stamps. A derived key is a hash of the input, and two identical calls a minute
   * apart are usually two things somebody wants to happen twice.
   *
   * Needs a shared {@link ActionKvAdapter} to mean anything across replicas, exactly as single-flight does.
   */
  idempotency?: { replayTtlMs?: number };
  fetchImpl?: typeof fetch;
  /** The server's realtime channels, for the `realtime.publish` task. Set by `createServer`. */
  realtime?: ActionRealtime;
  /**
   * What each space's signatures are made from (`ctx.sign` / `ctx.verify` in its functions): at least 32 characters,
   * the SAME on every replica — a key one signed is checked by whichever the next request reaches. Each space and
   * environment signs with a key derived from it, so none can vouch for another. Absent, spaces sign nothing.
   */
  signingSecret?: string;
};

/** Re-exported so the module's own files import one place, and a deployment writing an `onRun` or an `onReject`
 *  sees the same shapes the module emits. */
export type {
  ActionEmailConfig,
  ActionEmailDelivery,
  ActionEmailMessage,
  ActionEmailTransport,
  ActionRejectRecord,
  ActionRunRecord
} from '@plitzi/sdk-shared';

export type ResolvedActionLimits = Required<ActionLimits>;

export type ActionRunRequest = {
  entry: ActionEntry;
  input: Record<string, unknown>;
  spaceId: number;
  environment: Environment;
  trigger: ActionTriggerType;
  /** Who asks: the session's person — or, for a call kept in the queue, who made it, as the session said then. */
  user?: RunUser;
  /**
   * The tenant the run is for, in a space that serves many: its kv, lists, realtime topics and jobs are that tenant's.
   * Set by what started the run, from where the request arrived (`req.ctx.spaceDeployment.tenant`) — never from input.
   */
  tenant?: RunTenant;
  /** Who is asking. Stated by whatever started the run — see {@link ActionTaskContext.callerId}. */
  callerId: string;
  /** The public origin of the request that started it — see {@link ActionTaskContext.origin}. */
  origin?: string;
  runId: string;
  /** Whatever started this run starts it again if it fails (a job with attempts left): its record says so (`retried`). */
  triedAgain?: boolean;
  /** Chain of run ids that caused this one; a run naming its own action is refused before its first node. */
  lineage?: string[];
  /**
   * The published version this run belongs to, when a page started it.
   *
   * The action was read as of this revision, so the connectors it calls are read as of it too — a flow and the
   * manifests it goes through are one published thing, and mixing versions inside one run is the discrepancy in
   * miniature.
   */
  at?: SpaceRevision;
  /**
   * The flags a tester forced, for a run started from a page allowed to debug — the same `qa` layer the page was
   * drawn with, so a forced feature is not on in the page and off in the flow behind it. Never what the SDK's own
   * `flags` say: those are the browser's claim, and a flow does not take a claim as a fact.
   */
  forcedFlags?: Record<string, boolean>;
  /**
   * Where the visitor who started the run stands in the space's gradual rollouts — their places, from their cookie — so
   * a flow sees a rolled-out flag as the page that called it was drawn with. None, a rollout's flag answers its own value.
   */
  rolloutBuckets?: Record<string, number>;
  emit?: (chunk: unknown) => void;
  /** Reports each step as it settles, for a caller watching the run happen. Absent for a plain request/response. */
  onNode?: (id: string, status: InteractionNodeStatus) => void;
  signal?: AbortSignal;
};

export type ActionRunResult = {
  runId: string;
  status: ActionRunStatus;
  /** Projected down to the document's declared `output`. Never the raw flow scope. */
  output: Record<string, unknown>;
  /** The same shape the dev-tools Interactions panel renders. Redacted before it leaves the process. */
  trace: InteractionNode[];
  /**
   * What the run did, step by step, without what any step was given or returned — the part a debugger may show to
   * anybody allowed to debug the page. The trace above is for authoring and development servers alone.
   */
  steps: ActionRunStep[];
  /** Why the run failed, when a step said so for the caller (`ActionRefusal`). Absent for every other failure. */
  error?: string;
  /**
   * The refusal's code, when its step gave one (`refuse('banned', …)`): what a page tells refusals apart by — a run's
   * specs could only read their words.
   */
  code?: string;
  /** The limit that stopped it, when one did (`ActionRunLimit`): what a job is retried by, or not. */
  limit?: ActionRunLimit;
};
