import { refusedCrossSite } from '@plitzi/sdk-kernel/http';
import { readRawBody } from '@plitzi/sdk-kernel/http';
import { isNavigation, safeRedirectTarget } from '@plitzi/sdk-kernel/http';
import { clearSessionCookies } from '@plitzi/sdk-kernel/identity';

import { exchangeStage } from './exchangeRoute';

import type { SSRContext } from '../pageContext';
import type { Stage } from '@plitzi/sdk-kernel/http';
import type { SSRRequest } from '@plitzi/sdk-kernel/types';
import type { SessionScope } from '@plitzi/sdk-shared';

/** What a page posted, as its text fields: a form, or JSON from a script. */
const postedFields = (req: SSRRequest): Record<string, string> => {
  if (!req.body) {
    return {};
  }

  const contentType = req.headers['content-type'];
  if (typeof contentType === 'string' && contentType.includes('application/json')) {
    try {
      const parsed = JSON.parse(req.body) as Record<string, unknown>;

      return Object.fromEntries(
        Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === 'string')
      );
    } catch {
      return {};
    }
  }

  return Object.fromEntries(new URLSearchParams(req.body));
};

/** Signing the person out of this host: their session ended where it is kept, then its cookies cleared here. */
const logoutStage =
  (path: string): Stage<SSRContext> =>
  async ctx => {
    const { config, raw, req, res } = ctx;
    if (req.method !== 'POST' || req.path !== path) {
      return false;
    }

    if (refusedCrossSite(ctx)) {
      return true;
    }

    req.body = await readRawBody(raw);

    // Revoked at the source first, then forgotten by the browser: clearing the cookie alone would leave the
    // credential itself working until it expired, for anyone who had already copied it.
    await config.adapters.identity?.endSession?.(req);
    clearSessionCookies(req, res, config.authCookie);

    // On a navigation a 204 keeps the browser on the stale (still logged-in) page. Redirect so the view
    // re-renders in its logged-out state; a fetch can keep the lean 204.
    if (isNavigation(req)) {
      res.setStatus(303);
      res.setHeader('Location', safeRedirectTarget(req));
      res.end();

      return true;
    }

    res.setStatus(204);
    res.end();

    return true;
  };

const isSessionScope = (value: unknown): value is SessionScope => value === 'site' || value === 'all';

/**
 * Signing the person out on every device (`endSessions`): `{ scope: 'site' }`, this host's sessions — a space's visitor
 * ending it on their phone too; `{ scope: 'all' }`, every session of the account. Said, never assumed: a sign-out the
 * page did not mean is one the person did not ask for. Guarded as a sign-out is — a page of another origin is refused.
 */
const logoutEverywhereStage =
  (path: string): Stage<SSRContext> =>
  async ctx => {
    const { config, raw, req, res } = ctx;
    const endSessions = config.adapters.identity?.endSessions;
    if (!endSessions || req.method !== 'POST' || req.path !== path) {
      return false;
    }

    if (refusedCrossSite(ctx)) {
      return true;
    }

    req.body = await readRawBody(raw);
    const { scope } = postedFields(req);
    const answer = (status: number, body: object): true => {
      res.setStatus(status);
      res.setHeader('Content-Type', 'application/json');
      res.send(JSON.stringify(body));

      return true;
    };
    if (!isSessionScope(scope)) {
      return answer(400, {
        error:
          'Say which sessions end: { "scope": "site" } for this site\'s, { "scope": "all" } for every one of the account',
        reason: 'invalid'
      });
    }

    if (!(await endSessions(req, scope))) {
      return answer(401, { error: 'Nobody is signed in here', reason: 'missing' });
    }

    clearSessionCookies(req, res, config.authCookie);
    if (isNavigation(req)) {
      res.setStatus(303);
      res.setHeader('Location', safeRedirectTarget(req));
      res.end();

      return true;
    }

    return answer(200, { scope, ended: true });
  };

/**
 * What a page server answers of its people's sessions on its own host, under `auth.basePath`. Signing out everywhere
 * always — no flow of `createAuth` ends a host's sessions. Where the flows are served elsewhere (`auth.flows: false`),
 * signing out of this host and handing it a credential too: only a request to this host can write or clear its
 * cookies. Signing in is never here — that is the flows'.
 */
export const hostSessionStages = (basePath: string, { flows }: { flows: boolean }): Stage<SSRContext>[] => [
  logoutEverywhereStage(`${basePath}/logout-everywhere`),
  ...(flows ? [] : [logoutStage(`${basePath}/logout`), exchangeStage(`${basePath}/exchange`)])
];
