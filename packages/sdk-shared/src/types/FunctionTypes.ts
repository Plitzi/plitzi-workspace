import type { ActionAccess } from './ActionTypes';
import type { InteractionCallbackParam } from './InteractionTypes';
import type { JobStatus } from './JobTypes';

/**
 * A space's own functions, as everything outside the runner sees them: the builder, the CLI, the MCP and the
 * platform that stores them. The contract the code itself is written against is `@plitzi/sdk-runtime`.
 */

/**
 * How much memory a task runs with, by name (`FUNCTION_SIZES` in `@plitzi/sdk-shared/actions`): small unless it asks
 * for more. The runner keeps a task's memory for it whole while it runs, so a small one leaves room for many beside it;
 * a space's plan says which sizes its tasks may ask for.
 */
export type FunctionSize = 'small' | 'medium' | 'large';

/**
 * What a task — or every task and route, declared once for all of them — asks to be given beyond an invocation's
 * default: CPU time, awaits not counted; wall time, from the moment it starts; and its size, the memory it runs with.
 * Never more than the space's plan or the server allows; asking for more than the server does is a problem when the
 * functions are saved, and a size the plan does not include is refused when the task runs, naming the plan.
 */
export type FunctionAskedLimits = { cpuMs?: number; wallMs?: number; size?: FunctionSize };

/** One task the functions declare: everything but its code — what the catalog shows and a step is drawn from. */
export type FunctionTaskManifest = {
  namespace: string;
  action: string;
  title: string;
  description?: string;
  params: Record<string, InteractionCallbackParam<Record<string, unknown>>>;
  /** What it asks for beyond the default — over what the functions ask for all of their tasks. */
  limits?: FunctionAskedLimits;
};

/** One job the functions declare (`defineFunctions({ jobs })`): everything but its code. */
export type FunctionJobManifest = {
  /**
   * Who may watch it besides whoever started it — a channel's access, read against the visitor's permissions in the
   * space. Absent, only whoever started it does.
   */
  watch?: ActionAccess;
  /** How long it may run, every slice together, in seconds — never past what the server allows. */
  maxSeconds?: number;
};

/**
 * A job as whoever may watch it sees it: what `ctx.jobs.get` answers, what `$job:<id>` says each time it moves, and
 * what `useJob` holds. Never its input or what it saved: those are its code's.
 */
export type FunctionJobView = {
  id: string;
  /** The job's name, as the functions declare it. */
  name: string;
  status: JobStatus;
  /** From 0 to 1, as its code last reported. */
  progress?: number;
  /** What it is doing, in its code's words. */
  step?: string;
  /** What it answered, once it succeeded. */
  result?: unknown;
  /** Why it failed — for a refusal, its code's own words; for anything else, that it failed. */
  error?: string;
  /** Epoch ms. */
  createdAt: number;
  updatedAt: number;
};

/** What a space's functions declare, read from the bundle when it is saved: its tasks, routes and reachable hosts. */
/**
 * One OAuth 2.0 connection a space's code makes on its visitors' (or its own) behalf, declared as data: any provider,
 * none of them known to the platform by name. `issuer` for one that publishes OpenID metadata — its endpoints are read
 * from `<issuer>/.well-known/openid-configuration` — or the endpoints themselves for one that does not.
 */
export type FunctionOAuthConnection = {
  /** An OpenID provider's issuer (`https://accounts.google.com`): the endpoints are discovered from it. */
  issuer?: string;
  /** Where the visitor is sent to consent, when there is no `issuer` (or to override what it publishes). */
  authorizeUrl?: string;
  /** Where the code is exchanged and the token refreshed, when there is no `issuer` (or to override it). */
  tokenUrl?: string;
  /** Where a token is revoked on `disconnect`, when the provider has one. */
  revokeUrl?: string;
  /** The space's credential holding the app's `clientId` and `clientSecret`: the code names it, never holds it. */
  credential: string;
  /** What is asked for, as the provider spells it. */
  scopes?: string[];
  /** More of the consent URL, as the provider needs it: `{ access_type: 'offline', prompt: 'consent' }`. */
  authorizeParams?: Record<string, string>;
  /** How the app proves who it is to `tokenUrl`: in the body (the default) or as HTTP Basic. */
  clientAuth?: 'body' | 'basic';
  /**
   * The code may read the access token (`ctx.oauth.token`), for a provider's SDK that runs in the page and asks for it
   * itself — Spotify's Web Playback, Google's Picker. Off by default: the token then leaves the server, as far as the
   * code hands it. The refresh token never does.
   */
  exposeToken?: boolean;
};

export type FunctionsManifest = {
  hosts: string[];
  tasks: FunctionTaskManifest[];
  /** The route keys, `'GET /board-assets/:board/:asset'`, as declared. */
  routes: string[];
  /** What every task and route asks for beyond the default, unless a task asks for its own. */
  limits?: FunctionAskedLimits;
  /** The OAuth connections its code makes (`ctx.oauth`), by the name the code calls them. */
  oauth?: Record<string, FunctionOAuthConnection>;
  /** The jobs it runs (`ctx.jobs.start`), by name. */
  jobs?: Record<string, FunctionJobManifest>;
};

/** One reason functions were not saved, where it is — what an editor underlines. */
export type FunctionsProblem = { file?: string; line?: number; column?: number; message: string };

/** The live draft: the source files, which copy of them this is, and what they declared when last saved. */
export type FunctionsDraft = {
  /** `{ "index.ts": "…", "lib/feed.ts": "…" }`. */
  files: Record<string, string>;
  /** Hand it back as `base` when saving: a draft that moved on since is refused rather than overwritten. */
  version: string;
  manifest: FunctionsManifest | null;
  /**
   * The functions the space's template brought, not installed yet: server code is kept in the space's own private
   * bucket, and a space created from a template has none at first. `template` names it, for the notice that offers to
   * install them.
   */
  offer: { template: string } | null;
  /** The sizes the space's plan lets a task ask for, smallest first: what the builder offers, the rest locked. */
  sizes: FunctionSize[];
};

/**
 * Why nothing was saved: `version`, the draft moved on since the copy this save started from; `storage`, Plitzi's
 * storage does not take it — the plan has none, it is full, it is out of reach or it did not answer (the error says which); `runner`, no functions runner answered to
 * read the code — the platform's failure, never the code's, so saving the same files again later is the fix.
 */
export type FunctionsRefusal =
  | { status: 409; error: string; limit: 'version' }
  | { status: 402 | 409 | 503; error: string; limit: 'storage' }
  | { status: 503; error: string; limit: 'runner' };

export type FunctionsSaveResult =
  | { ok: true; version: string; manifest: FunctionsManifest }
  | { ok: false; problems: FunctionsProblem[] }
  | { ok: false; refusal: FunctionsRefusal };
