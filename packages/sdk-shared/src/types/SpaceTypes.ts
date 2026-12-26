import type { ContentSecurity, ResponseHeaders } from '../responseSecurity';
import type { ActionDocument } from './ActionTypes';
import type { ReviewerSaid } from '../reviews';
import type { Environment } from './CommonTypes';
import type { ConnectorManifestDraft } from './ConnectorTypes';
import type { TestsStanding } from '../spaceTests/types';
import type { TenantBillingView, TenantStatus, TenantSuspensionReason } from '../tenants/types';

export type SpaceCredentialProvider =
  | 's3'
  | 'r2'
  | 'ssr'
  | 'custom'
  | 'smtp'
  | 'github'
  | 'cloudflare'
  | 'netlify'
  | 'vercel'
  | 'ftp'
  | 'stripe'
  | 'paypal'
  | 'paddle';

/**
 * A connector manifest as the builder sees it.
 *
 * The manifest is server-side state — it names endpoints and an auth scheme — so this shape exists for the editor
 * and for the API that maintains it, never for a published page. What reaches a visitor is the connector's
 * identifier and nothing else.
 */
export type SpaceConnector = {
  id: number;
  identifier: string;
  name: string;
  manifest: ConnectorManifestDraft;
  createdAt: number;
  updatedAt: number;
};

/**
 * A server action as the builder sees it.
 *
 * The document is server-side state — it names credentials, connectors and steps — so this shape exists for the
 * editor and the API that maintains it, never for a published page. What reaches a visitor is the action's
 * identifier and its input/output fields, derived server-side.
 */
export type SpaceAction = {
  id: number;
  identifier: string;
  name: string;
  document: ActionDocument;
  createdAt: number;
  updatedAt: number;
};

export type SpaceCredential = {
  identifier: string;
  name: string;
  provider: SpaceCredentialProvider;
  /** The engine of the database it names, when it names one (`mysql`…); never its address. Read by the list. */
  database?: string | null;
  inUse: boolean;
  usedIn: {
    usedFrom: string;
    name: string;
  }[];
  createdAt: number;
  updatedAt: number;
};

/**
 * A person given one of the space's visitor roles (`settings.visitorRoles`), by email. `claimed` says whether an
 * account has taken it yet: a role given to an address waits for somebody to sign in with it, verified.
 */
export type SpaceVisitor = {
  id: number;
  email: string;
  role: string;
  claimed: boolean;
  createdAt: number;
  updatedAt: number;
};

/** The space's own accounts, as Settings → Sign-in reads them. */
export type SpaceAccountsSettings = {
  enabled: boolean;
  store: 'platform' | 'database';
  /** The database credential its accounts are kept in, when `store` is `database`. */
  credential: string | null;
  /** The SMTP credential its accounts' emails go out through; none, and none is sent. */
  mailCredential: string | null;
};

/** How the space serves its tenants, as Settings → Tenants reads it. */
/**
 * The picture the deployment made of the space for its shared links — what a page and a space that name none show:
 * whether this deployment makes one at all, and the one it made, as a data URI the builder draws, with when (seconds,
 * UTC) — null while none is made.
 */
export type SpaceShareImage = { available: boolean; image: string | null; madeAt: number | null };

export type SpaceTenancy = {
  enabled: boolean;
  addressing: ('domain' | 'subdomain' | 'path')[];
  required: boolean;
  servesEnvironment: string | null;
  servesRevision: number | null;
  store: 'platform' | 'database';
  /** The database credential its tenants are kept in, when `store` is `database`. */
  credential: string | null;
  /** The space's own address on the platform, which its tenants' addresses hang off. */
  spaceHost: string;
  accounts: SpaceAccountsSettings;
};

/** The space's data key as its owner exports it: base64, and how it opens what was sealed. */
export type SpaceDataKeyExport = {
  key: string;
  algorithm: string;
  opensWith: string;
  sealedIn: string[];
};

/** A tenant the space serves, as its managers see it: its own brand values, its addresses and its domains. */
export type SpaceTenant = {
  id: string;
  slug: string;
  name: string;
  status: TenantStatus;
  /** The values it set; the fields it did not read their defaults. */
  brand: Record<string, unknown>;
  /** The plan it was given (`settings.tenants.plans`); none, the default. */
  plan: string | null;
  /** What its plan includes. */
  features: string[];
  /** The people its plan holds, those bought included; none, its plan counts no one. */
  seats: number | null;
  /** Its subscription to a plan — as its provider last said, or paid by hand; none when it pays for none. */
  billing: TenantBillingView | null;
  /** Why it is suspended, while it is. */
  suspension: { reason: TenantSuspensionReason; note: string | null; at: number } | null;
  addresses: string[];
  domains: { domain: string; verified: boolean; records: { type: string; name: string; value: string }[] }[];
};

/** What the domain's records said, looked for now. */
export type SpaceTenantDomainCheck = {
  verified: boolean;
  ownership: { ok: boolean; expected: string; found: string[] };
  routing: { ok: boolean; expected: string; found: string[] };
};

/** One environment's runtime — the space's own server code run beside the platform — and how it last was. */
export type SpaceRuntimeEnvironment = {
  environment: string;
  /** 0 for the draft. */
  revision: number;
  /** The packed code it runs, by what its bytes are. */
  digest: string;
  status: 'waiting' | 'starting' | 'ready' | 'failed' | 'stopping' | 'stopped';
  /** Why it is not running, for whoever manages the space. */
  error: string | null;
  /** Why it is kept stopped: `idle` (unused for too long) or `manual`. */
  stoppedReason: 'idle' | 'manual' | null;
  /** When a running one stops for being unused, unless something uses it before — unix seconds. */
  idleStopsAt: number | null;
  /** The paths of the space it answers itself (`/mcp`). */
  endpoints: string[];
  /** Its tasks, as flows name them (`board.create`). */
  tasks: string[];
  startedAt: number | null;
  /** The size it runs at — or will start at — by name (`SpaceRuntimeSizeOption['name']`). */
  size: string;
  /**
   * Its functions it can never run at that size, as it found when it last started: each invocation is admitted against
   * what the runtime has beside what it holds at rest, so one that needs more fails every time, however long it waits.
   * `null` when every one fits, or before it said.
   */
  tooSmall: SpaceRuntimeTooSmall | null;
  /**
   * Why a runtime started is waiting for its code, as it said when it last asked the platform for it — Plitzi under
   * maintenance, the environment under maintenance, the platform out of reach — since when and how many times it asked.
   * `null` while it waits for nothing.
   */
  waitingFor: SpaceRuntimeWaiting | null;
};

/** Why a runtime waits for its code (`SpaceRuntimeEnvironment['waitingFor']`). */
export type SpaceRuntimeWaiting = {
  reason: 'platform-maintenance' | 'space-maintenance' | 'platform-down';
  /** Since when it waits — unix seconds. */
  since: number;
  /** How many times it asked for its code. */
  attempts: number;
};

/** A runtime too small for its own functions (`SpaceRuntimeEnvironment['tooSmall']`). */
export type SpaceRuntimeTooSmall = {
  /** Each function it can never run, and what one invocation of it holds, in MB — largest first. */
  functions: { name: string; needsMb: number }[];
  /** What it has for its functions beside what it holds at rest, in MB. */
  roomMb: number;
  /** The smallest size that runs them all, by name; `null` when none does. */
  size: string | null;
};

/** A size a runtime may run at: what its pod may spend, how many of it the space bought, and its price a month. */
export type SpaceRuntimeSizeOption = {
  name: string;
  label: string;
  /** As Kubernetes reads it: `250m` is a quarter of a core. */
  cpu: string;
  /** As Kubernetes reads it: `256Mi`. */
  memory: string;
  /** How many of it the space bought, each running one environment; `null` where it is not bounded. */
  bought: number | null;
  /** Its price a month, in euro cents, VAT included. */
  displayAmount: number;
};

/** A space's runtime: every environment's, and the names of the variables it starts with — never their values. */
export type SpaceRuntime = {
  environments: SpaceRuntimeEnvironment[];
  variables: string[];
  /** Every size there is, smallest first. */
  sizes: SpaceRuntimeSizeOption[];
  /** How long a runtime may go unused before it is stopped; 0 when the platform never stops one. */
  idleMinutes: number;
};

export type SpaceDeployment = {
  id: number;
  environment: Environment;
  revision: number | null;
  domain: string;
  isVerified: boolean;
  default: boolean;
  /** What serves it: Plitzi's page servers (`ssr`), or the provider holding a copy of the site. */
  provider: 'ssr' | DeployProviderId;
  /** How it serves the space. */
  mode: DeployMode;
  credential: SpaceCredential | null;
  /** The deploy a publish or rollback queued, on a target holding a copy of the site. */
  deployId?: number | null;
  createdAt: number;
  updatedAt: number;
};

/**
 * A space's environment under maintenance, as its owner put it: its visitors are shown its maintenance page (or the
 * server's) with a 503 at every address, and its calls answered 503, while its own people — and whoever holds the link —
 * see it as it is. `bypass` is the link's token, hashed.
 */
export type SpaceMaintenance = {
  /** When it began, ISO. */
  since: string;
  /** When it is expected to end, ISO — said to visitors and in `Retry-After`; nothing ends it but its owner. */
  until?: string;
  /** What visitors are told: on the server's own page, in a call's refusal, and to the space's maintenance page. */
  message?: string;
  /** Who began it, for its owner's own record. */
  by?: string;
};

/** How a domain serves its space: Plitzi's page servers, an SPA, every page prerendered, or a server of
 *  the owner's own. */
export type DeployMode = 'ssr' | 'spa' | 'static' | 'selfHosted';

/** The providers a copy of the site may be deployed to — the server's `deploys/providers`. */
export type DeployProviderId =
  'github' | 's3' | 'amplify' | 'r2' | 'cloudflarePages' | 'netlify' | 'vercel' | 'ftp' | 'download' | 'selfHosted';

export type DeployStatus = 'queued' | 'building' | 'uploading' | 'succeeded' | 'failed' | 'canceled';

/** One deploy as a list says it. */
export type SpaceDeploySummary = {
  id: number;
  domain: string;
  kind: 'deploy' | 'redeploy' | 'rollback';
  status: DeployStatus;
  environment: Environment;
  revision: number;
  mode: DeployMode;
  provider: DeployProviderId;
  error: string | null;
  url: string | null;
  reference: string | null;
  files: number | null;
  bytes: number | null;
  /** Kept: downloadable, and shipped again by a rollback without rebuilding. */
  kept: boolean;
  by: { id: number; username: string } | null;
  /** UTC seconds. */
  createdAt: number;
  startedAt: number | null;
  finishedAt: number | null;
};

/** The SDK, React and `@plitzi/sdk-server` a build runs. */
export type DeployVersions = { sdk: string; react: string; sdkServer: string };

/** One deploy with what it said as it ran. */
export type SpaceDeployDetail = SpaceDeploySummary & {
  log: { at: number; level: 'info' | 'warn' | 'error'; line: string }[];
  versions: DeployVersions | null;
};

/** A setting of a provider, or of every target holding a copy (`targetFields`). */
export type DeployProviderField = { key: string; label: string; required: boolean; hint?: string; example?: string };

/** A provider as the console and the builder offer it. */
export type DeployProviderInfo = {
  id: DeployProviderId;
  label: string;
  description: string;
  modes: DeployMode[];
  signIn:
    | { kind: 'credential'; credential: string; fields: string[] }
    | { kind: 'bucket'; cdn: 's3' | 'r2' }
    | { kind: 'none' };
  atomic: boolean;
  fields: DeployProviderField[];
};

/** One domain of a space as a target: how it serves the space and where it stands. */
export type SpaceTarget = {
  id: number;
  domain: string;
  verified: boolean;
  /** A host of Plitzi's own (the space's address, or one of the platform's): always served by its page servers. */
  plitziOwned: boolean;
  /**
   * The space's own address (`<space>.plitzi.app`): it shows the draft as it is saved, always — what is published on
   * it is never what it serves, so it is no place to publish a version to (a domain of the space's own is).
   */
  ownAddress: boolean;
  mode: DeployMode;
  provider: 'ssr' | DeployProviderId;
  providerLabel: string;
  atomic: boolean;
  environment: Environment;
  /** Pinned; none follows its environment's latest. */
  revision: number | null;
  /** What it serves, and what rolling it back would put back. */
  serves: SpaceServedVersion | null;
  rollback: SpaceServedVersion | null;
  /** Its provider's settings and every target's (`basePath`, `staticPaths`), as kept. */
  config: Record<string, unknown> | null;
  credential: { identifier: string; name: string } | null;
  bucket: { identifier: string; name: string; cdn: { identifier: string; name: string } } | null;
  protected: boolean;
  hook: boolean;
  lastDeploy: SpaceDeploySummary | null;
  running: SpaceDeploySummary | null;
  /** Newer versions than it runs, said. */
  update: { words: string; runs: DeployVersions; newest: DeployVersions } | null;
  /** Its plan no longer includes its kind of deploy. */
  locked: { error: string; requires: string; upgradeUrl: string } | null;
  /** A server of the owner's own past the oldest version Plitzi answers: rebuilt before it is served again. */
  required: string | null;
  /** The records its DNS must hold, and whether the last sweep saw them. */
  dns: SpaceDomainDns;
  /** What its pages are held to; none on a host of Plitzi's, held to what the platform sets. */
  security: SpaceDomainSecurity | null;
};

/**
 * The mode of a page's Content-Security-Policy: `report-only` reports what it would refuse, `enforce` refuses it, `off`
 * sends none.
 */
export type SpaceCspMode = 'off' | 'report-only' | 'enforce';

/** How far browsers keep to https on a domain: not at all, that host, or every sub-domain of it too. */
export type SpaceDomainHsts = 'off' | 'host' | 'subdomains';

/** What one domain of the space's own holds its pages to — Plitzi's hosts are held to what the platform sets. */
export type SpaceDomainSecurity = {
  hsts: SpaceDomainHsts;
  /** Its Content-Security-Policy's mode; none is Plitzi's default (`SpaceSecurity.serverCspMode`). */
  cspMode: SpaceCspMode | null;
  /** The https origins that may frame its pages, beside its own. */
  frameAncestors: string[];
  /** The sources each kind of content its pages load may come from, beside its own address; none, no list. */
  contentSecurity: ContentSecurity;
  /** Headers of its own on every response, by name. */
  headers: ResponseHeaders;
};

/** What the browser refused, or would refuse, under a domain's Content-Security-Policy — kept a week. */
export type SpaceCspReport = {
  environment: string;
  page: string;
  blocked: string;
  directive: string;
  source: string;
  sample: string;
  disposition: 'report' | 'enforce';
  firstSeenAt: number;
  lastSeenAt: number;
  times: number;
};

/** The space's security, as Settings → Security draws it. */
export type SpaceSecurity = {
  /** What Plitzi's own addresses are held to: the space's, its previews, the platform's sites. */
  plitziCspMode: SpaceCspMode;
  /** What a domain of the owner's that says none of its own is held to. */
  serverCspMode: SpaceCspMode;
  reports: SpaceCspReport[];
};

/** A record a domain's DNS must hold: its TXT proves the domain is the owner's, its CNAME or A sends it to Plitzi. */
export type SpaceDnsRecord = {
  type: 'TXT' | 'CNAME' | 'A';
  name: string;
  value: string;
  purpose: 'ownership' | 'routing';
};

/** A domain's DNS, as the last sweep left it — no lookup made to say it. */
export type SpaceDomainDns = {
  /** Plitzi's own wildcard: nothing to prove, nothing to publish. */
  platformOwned: boolean;
  /** Exactly what to create in the domain's zone, empty when there is nothing to do. */
  required: SpaceDnsRecord[];
  /** The last sweep did not see the records — or its resolver could not answer. */
  lastCheckFailed: boolean;
  /** While a verified domain's records are missing: when it stops being served (UTC epoch seconds). */
  graceExpiresAt: number | null;
};

/** One lookup of a check: what was expected, what answered. */
export type SpaceDnsCheck = {
  ok: boolean;
  outcome: 'found' | 'absent' | 'unknown';
  expected: string;
  found: string[];
  error?: string;
};

/** A domain's records checked right now. */
export type SpaceDomainVerification = {
  domain: string;
  platformOwned: boolean;
  required: SpaceDnsRecord[];
  ownership: SpaceDnsCheck;
  routing: SpaceDnsCheck;
  checkedAt: number;
};

export type SpaceTargets = {
  targets: SpaceTarget[];
  providers: DeployProviderInfo[];
  targetFields: (DeployProviderField & { modes: DeployMode[] })[];
  limits: { deployTargets: number; keptArtifacts: number; deployMinutesPerMonth: number | null };
  deployMinutes: { used: number; limit: number | null };
};

/** A publish set for later: published when due, as whoever set it — or why it was not. */
export type SpaceScheduledPublish = {
  id: number;
  domain: string;
  environment: Environment;
  revision: number;
  /** UTC seconds. */
  at: number;
  status: 'pending' | 'published' | 'failed' | 'canceled';
  error: string | null;
  by: { id: number; username: string } | null;
};

/** What publishing a revision on a domain would do, before it does. */
export type SpacePublishCheck = {
  domain: string;
  mode: DeployMode;
  revision: number;
  deploy: { needed: boolean; reasons: string[] };
  /** What of the revision runs on a server: on Plitzi for an SPA, impossible for a prerendered site. */
  serverFeatures: string[];
  locked: { error: string; requires: string; upgradeUrl: string } | null;
  /**
   * What the environment's policy asks of a publish (`asks`, said: "1 approval of the team"), and why this one would be
   * refused (`refusal`) — none when it may go.
   */
  approval: { asks: string | null; refusal: string | null };
};

/**
 * What one version of a space is made of: the draft (`main`) a snapshot would freeze, or a snapshot as it was frozen.
 * Counts and names, never contents — what the builder shows before a snapshot is made, and what `plitzi create --from`
 * says it is taking out.
 */
export type SpaceVersionContents = {
  environment: Environment;
  /** 0 for the draft. */
  revision: number;
  /** A snapshot's own words and moment; none for the draft. */
  snapshot: { description: string; publishedAt: string } | null;
  pages: number;
  layouts: number;
  /** The space's components, each its own tree — frozen with the version like the pages. */
  components: number;
  elements: number;
  /** Every plugin installed, and whether the source it was built from is kept with this version. */
  plugins: { type: string; source: boolean }[];
  actions: number;
  connectors: number;
  /** What the space's functions declare, or none when it has none. */
  functions: { tasks: number; routes: number } | null;
  /** Its runtime, and whether the source it was packed from is kept with this version — none when it has none. */
  runtime: { source: boolean } | null;
};

/** One snapshot as the publish sheet lists it: its words, its moment, who made it and the domains serving it now. */
export type SpaceSnapshot = {
  environment: Environment;
  revision: number;
  description: string;
  /** ISO 8601, UTC. */
  publishedAt: string;
  /** None for a snapshot made before its author was kept. */
  by: { id: number; username: string } | null;
  domains: string[];
  /** Where a member looks at it before any domain serves it: its own address, never for search. */
  previewUrl: string;
  /** How its tests stood when they were last played on it; none when they were not. */
  tests?: TestsStanding | null;
};

/** A version as a domain serves it: an environment and a revision of it, 0 for the draft. */
export type SpaceServedVersion = { environment: Environment; revision: number };

/** One move of a domain: what it serves from then on, what it served before, who and why. */
export type SpaceRelease = {
  id: number;
  domain: string;
  environment: Environment;
  revision: number;
  followsLatest: boolean;
  previous: SpaceServedVersion | null;
  kind: 'publish' | 'rollback';
  /** The deploy that shipped it, on a target holding a copy of the site. */
  deployId: number | null;
  by: { id: number; username: string } | null;
  /** Unix seconds. */
  at: number;
  /** Who approved the version it put on the domain — its sign-off — the team's and a client's, from its reviews. */
  approvedBy: ReviewerSaid[];
};

/** A domain's releases, newest first, and what rolling it back would serve — none when there is nothing before. */
export type SpaceReleases = { releases: SpaceRelease[]; rollback: SpaceServedVersion | null };

/** A space's domain as its releases read it: what it serves now, and what a rollback would put back. */
export type SpaceDomainRelease = {
  domain: string;
  verified: boolean;
  serves: SpaceServedVersion | null;
  followsLatest: boolean;
  rollback: SpaceServedVersion | null;
  /** Where its site is: `Plitzi`, or a copy on a provider (`GitHub Pages · SPA`). */
  where?: string;
  /** What it asks of a publisher, when anything: a deploy that failed, newer versions out, a plan that dropped it. */
  asks?: string;
};

/** How a publish or a rollback went: the release it recorded, or the platform's refusal in its own words. */
/** Where an environment of a space stands, as its owner reads it: under maintenance since when, or not. */
export type SpaceMaintenanceStatus = {
  environment: Environment;
  maintenance?: SpaceMaintenance;
};

/** A space's maintenance begun or ended — or refused in the deployment's words (no maintenance page in use there). */
export type SpaceMaintenanceOutcome =
  { done: true; status: SpaceMaintenanceStatus } | { done: false; reason: string; code?: string };

export type SpaceReleaseOutcome =
  | {
      done: true;
      release: SpaceRelease;
      /** The deploy it queued, on a domain whose site a provider holds. */ deployId?: number;
    }
  | { done: false; reason: string; code?: string };

/**
 * What changes going from one version of a space to another — the draft against a snapshot (what a snapshot would
 * freeze), a snapshot against what a domain serves (what a publish would change): pages by name, the rest counted.
 */
export type SpaceVersionChanges = {
  pages: { added: string[]; removed: string[]; changed: string[] };
  layouts: number;
  components: number;
  styles: boolean;
  fonts: boolean;
  settings: boolean;
  variables: boolean;
  plugins: { added: string[]; removed: string[]; changed: string[] };
  actions: number;
  connectors: number;
  data: boolean;
  functions: boolean;
  runtime: boolean;
  /** How many of these differ: 0 is the same version twice. */
  total: number;
};
