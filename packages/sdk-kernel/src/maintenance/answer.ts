import { isBypass } from './state';
import { maintenanceNow } from './watch';
import { cookieOf } from '../identity/cookies';

import type { MaintenanceState } from './state';
import type { Stage } from '../http/types';

/** The query parameter the operator opens the deployment with, the cookie it leaves, and the header a script sends. */
export const MAINTENANCE_PARAM = 'plitzi-maintenance';
export const MAINTENANCE_COOKIE = 'plitzi-maintenance';
export const MAINTENANCE_HEADER = 'x-plitzi-maintenance';

/** What a request is answered under maintenance — or that it passes, an operator's, with the cookie to leave. */
export type MaintenanceVerdict =
  { pass: true; setCookie?: string } | { pass: false; status: 503; headers: Record<string, string>; body: string };

/** What is read of a request: wherever it comes from — the pipeline, Express. */
export interface MaintenanceAsk {
  path: string;
  query: Record<string, string | undefined>;
  header: (name: string) => string | undefined;
  secure: boolean;
}

/**
 * Paths whose callers read JSON: a page's calls, its server data, its routes, its channels — answered in words a page
 * can show.
 */
export const MAINTENANCE_CALLS = /^\/(?:[^/]+\/)?(?:_action|_rsc|fn|_realtime|_render|_plitzi\/queued)(?:\/|$)/;

const DEFAULT_MESSAGE = 'We are making some improvements and will be back shortly.';

/** What a visitor is told of a maintenance: its own message, or the default one. */
export const maintenanceMessage = (state: MaintenanceState): string => (state.on && state.message) || DEFAULT_MESSAGE;

/** Seconds until it is expected to end, or five minutes where it does not say: what `Retry-After` tells a client. */
export const maintenanceRetryAfter = (state: MaintenanceState): number => {
  const until = state.on && state.until ? Date.parse(state.until) - Date.now() : Number.NaN;

  return Number.isFinite(until) && until > 0 ? Math.ceil(until / 1000) : 300;
};

const escape = (text: string): string => text.replace(/[&<>"']/g, character => `&#${String(character.charCodeAt(0))};`);

/** The page a visitor sees: on its own, nothing loaded from anywhere, light and dark — a space's, where it has none. */
export const maintenancePageHtml = (state: MaintenanceState): string => {
  const message = maintenanceMessage(state);
  const until =
    state.on && state.until
      ? `<p class="until">Expected back by <time datetime="${escape(state.until)}">${escape(new Date(state.until).toUTCString())}</time>.</p>`
      : '';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Under maintenance</title>
<style>
:root { color-scheme: light dark; --bg: #f8fafc; --fg: #0f172a; --muted: #475569; --card: #ffffff; --line: #e2e8f0; }
@media (prefers-color-scheme: dark) { :root { --bg: #0b1120; --fg: #e2e8f0; --muted: #94a3b8; --card: #111827; --line: #1f2937; } }
body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: var(--bg); color: var(--fg);
  font: 16px/1.6 system-ui, -apple-system, "Segoe UI", sans-serif; padding: 16px; box-sizing: border-box; }
main { max-width: 32rem; background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 32px; }
h1 { margin: 0 0 8px; font-size: 1.5rem; }
p { margin: 0 0 8px; color: var(--muted); }
</style>
</head>
<body>
<main>
<h1>Under maintenance</h1>
<p>${escape(message)}</p>
${until}
</main>
</body>
</html>
`;
};

/**
 * What a request is answered while the process is under maintenance: the operator's — the token of this maintenance, by
 * the query (then a cookie), the cookie or the header — passes; anything else is a 503 with `Retry-After`, a page for a
 * visitor and words for a page's calls. Out of maintenance, everything passes.
 */
export const maintenanceVerdict = (
  ask: MaintenanceAsk,
  state: MaintenanceState = maintenanceNow(),
  cookie: string = MAINTENANCE_COOKIE
): MaintenanceVerdict => {
  if (!state.on) {
    return { pass: true };
  }

  const asked = ask.query[MAINTENANCE_PARAM];
  if (asked !== undefined && isBypass(state, asked)) {
    return {
      pass: true,
      setCookie: `${cookie}=${encodeURIComponent(asked)}; Path=/; HttpOnly; SameSite=Lax${ask.secure ? '; Secure' : ''}`
    };
  }

  if (isBypass(state, ask.header(MAINTENANCE_HEADER)) || isBypass(state, cookieOf(ask.header('cookie'), cookie))) {
    return { pass: true };
  }

  const headers = {
    'Retry-After': String(maintenanceRetryAfter(state)),
    'Cache-Control': 'no-store',
    // Said as the server's own maintenance, under the name the operator's token is asked by: a page's offline worker
    // leaves it as it is, rather than drawing the copy it keeps for a server gone over this live page.
    [MAINTENANCE_HEADER]: 'platform'
  };
  const message = maintenanceMessage(state);
  const wantsJson =
    MAINTENANCE_CALLS.test(ask.path) ||
    (/json/.test(ask.header('accept') ?? '') && !/html/.test(ask.header('accept') ?? ''));

  return wantsJson
    ? {
        pass: false,
        status: 503,
        headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({ error: message, reason: 'maintenance', ...(state.until ? { until: state.until } : {}) })
      }
    : {
        pass: false,
        status: 503,
        headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' },
        body: maintenancePageHtml(state)
      };
};

const headerOf = (headers: Record<string, string | string[] | undefined>, name: string): string | undefined => {
  const value = headers[name];

  return Array.isArray(value) ? value[0] : value;
};

/** Answers a refused request in its caller's own protocol — or nothing (`false`), and it is the 503. */
export type MaintenanceAnswer = (ctx: Parameters<Stage>[0], state: MaintenanceState) => Promise<boolean>;

/**
 * The pipeline's: after `/health` and `/_stats` — an orchestrator keeps reading them — and before anything else, so
 * nothing of the deployment's runs while its databases change. `json` answers every refusal in words: a server whose
 * callers are programs (a worker, an MCP server) never sends them the page. `answer` says it in the caller's own
 * protocol first, where a 503 would read as a server that is broken.
 */
export const createMaintenanceStage =
  (options: { json?: boolean; answer?: MaintenanceAnswer } = {}): Stage =>
  async ctx => {
    const { req, res } = ctx;
    const verdict = maintenanceVerdict({
      path: req.path,
      query: req.query,
      header: name => (options.json && name === 'accept' ? 'application/json' : headerOf(req.headers, name)),
      secure: req.protocol === 'https'
    });
    if (verdict.pass) {
      if (verdict.setCookie) {
        res.setHeader('Set-Cookie', verdict.setCookie);
      }

      return false;
    }

    if (await options.answer?.(ctx, maintenanceNow())) {
      return true;
    }

    res.setStatus(verdict.status);
    for (const [name, value] of Object.entries(verdict.headers)) {
      res.setHeader(name, value);
    }
    res.send(verdict.body);

    return true;
  };

/** A page server's: a page for a visitor, words for a page's calls. */
export const maintenanceStage: Stage = createMaintenanceStage();

/** The request and response an Express-style app hands a middleware: what this one reads and writes of them. */
interface MiddlewareRequest {
  path: string;
  query: unknown;
  headers: Record<string, string | string[] | undefined>;
  secure?: boolean;
}
interface MiddlewareResponse {
  setHeader: (name: string, value: string) => unknown;
  status: (code: number) => { send: (body: string) => unknown };
}

/** What an orchestrator reads, answered under maintenance as before: it must keep the replicas in rotation. */
const PROBES = ['/health', '/_stats'];

const under = (requested: string, roots: readonly string[]): boolean =>
  roots.some(root => requested === root || requested.startsWith(`${root}/`));

/**
 * The same, for a role of the deployment on Express rather than on the pipeline (an API, a GraphQL server). `/health`
 * and `/_stats` pass whatever the order the app mounts them in; `except` names more of what operations read — an
 * autoscaler's load, an alerting hook; `json` answers every refusal in words, for a role whose callers are programs.
 */
export const maintenanceMiddleware =
  (options: { except?: readonly string[]; json?: boolean } = {}) =>
  (req: MiddlewareRequest, res: MiddlewareResponse, next: () => void): void => {
    if (under(req.path, [...PROBES, ...(options.except ?? [])])) {
      next();

      return;
    }

    const query =
      typeof req.query === 'object' && req.query !== null
        ? Object.fromEntries(
            Object.entries(req.query).flatMap(([key, value]) => (typeof value === 'string' ? [[key, value]] : []))
          )
        : {};
    const verdict = maintenanceVerdict({
      path: req.path,
      query,
      // An API's callers read JSON whatever they accept: `json` answers them in words, never the page.
      header: name => (options.json && name === 'accept' ? 'application/json' : headerOf(req.headers, name)),
      secure: req.secure === true
    });
    if (verdict.pass) {
      if (verdict.setCookie) {
        res.setHeader('Set-Cookie', verdict.setCookie);
      }

      next();

      return;
    }

    for (const [name, value] of Object.entries(verdict.headers)) {
      res.setHeader(name, value);
    }
    res.status(verdict.status).send(verdict.body);
  };

/** What `/health` says of it: under maintenance, since when, until when. Nothing out of maintenance. */
export const maintenanceHealth = (state: MaintenanceState = maintenanceNow()): Record<string, unknown> =>
  state.on ? { maintenance: { on: true, since: state.since, ...(state.until ? { until: state.until } : {}) } } : {};
