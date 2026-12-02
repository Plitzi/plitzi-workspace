import { readRawBody } from '@plitzi/sdk-kernel/http';
import { isNavigation, safeRedirectTarget } from '@plitzi/sdk-kernel/http';
import { isRecord } from '@plitzi/sdk-shared/helpers';

import type { UserAccess } from '../../auth/access';
import type { Auth } from '../../auth/createAuth';
import type { AuthRequest } from '../../auth/routes';
import type { BaseContext, Stage } from '@plitzi/sdk-kernel/http';
import type { SSRRequest } from '@plitzi/sdk-kernel/types';

const parseBody = (raw: string | undefined, contentType: string | undefined): unknown => {
  if (!raw) {
    return undefined;
  }

  if (typeof contentType === 'string' && contentType.includes('application/json')) {
    try {
      return JSON.parse(raw);
    } catch {
      return undefined;
    }
  }

  return Object.fromEntries(new URLSearchParams(raw));
};

const texts = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];

/**
 * A body naming who the caller is (`details`: the session, a sign-in, a renewal), with the roles and permissions
 * `access` gives them on the page that asked — what the page itself was drawn with. Answered from the account alone, a
 * tenant's owner signed in (or renewed) on its page and was told they held nothing there: the page they were on hid
 * itself as it hydrated.
 */
const detailsThroughAccess = async (body: object, req: SSRRequest, access: UserAccess): Promise<object> => {
  const details = 'details' in body ? body.details : undefined;
  if (!isRecord(details) || typeof details.id !== 'number') {
    return body;
  }

  const token = 'access_token' in body && typeof body.access_token === 'string' ? body.access_token : '';
  const held = await access(
    {
      token,
      id: details.id,
      username: typeof details.username === 'string' ? details.username : '',
      email: typeof details.email === 'string' ? details.email : '',
      verified: details.verified === true,
      roles: texts(details.roles),
      permissions: texts(details.permissions)
    },
    req
  );

  return { ...body, details: { ...details, roles: held.roles, permissions: held.permissions } };
};

/**
 * Serves the whole `/auth` surface: signing in and out, renewing before the credential lapses, answering who this
 * is, revoking every session, and whichever of signup and password reset the deployment offers.
 *
 * A page server that stops at login and logout leaves a space unable to keep anybody signed in — the SDK renews
 * against `refreshUrl`, and with nothing there a visitor is signed out the moment their access token ages out. So
 * `createServer({ auth })` mounts these, and a deployment gets the whole cycle rather than the two ends of it.
 *
 * It owns login and logout too, rather than leaving them to the adapter-only stages that can also answer on those
 * paths: those know how to establish a session and nothing about the account behind it, so they can only answer a
 * bodyless 200 where this one returns the grant — the token, its expiry and who it belongs to. Whichever runs is
 * what a caller gets, so having both live meant a signed-in client that could not tell it had signed in.
 * `createServer` stands the adapter-only pair down when an auth kernel is present.
 */
export const createAuthApiStage = (
  auth: Auth,
  basePath = auth.basePath,
  /** What a person holds beyond their account's roles (`createServer({ access })`), told in every body naming them. */
  access?: UserAccess
): Stage<BaseContext> => {
  const byPath = new Map(auth.routes.map(route => [`${basePath}${route.path}`, route]));

  return async ctx => {
    const { req, res, raw } = ctx;
    const route = byPath.get(req.path);

    if (!route || route.method !== req.method) {
      return false;
    }

    // The guard runs here rather than in front of the whole pipeline: a page server answers plenty of requests
    // that are nobody's, and `/auth/session` is the one path that has to know the difference.
    const decision = await auth.authorize(req, req.path);
    if (!decision.ok) {
      res.setStatus(decision.status);
      res.setHeader('Content-Type', 'application/json');
      res.send(JSON.stringify({ error: 'Access Not Authorized', reason: decision.reason }));

      return true;
    }

    req.body = req.method === 'POST' ? await readRawBody(raw) : undefined;

    const authRequest: AuthRequest = {
      headers: req.headers,
      hostname: req.hostname,
      query: req.query,
      body: parseBody(req.body, req.headers['content-type']),
      ...(req.body === undefined ? {} : { rawBody: req.body }),
      actor: decision.actor
    };

    const outcome = await route.handler(authRequest);

    auth.applySession(req, res, outcome);

    // A posted `<form>` has left the page it was on: it needs a view, not a body it cannot render. Back to where
    // it asked to go when the flow succeeded, back to the flow's own path when it did not, so the form reappears.
    if (isNavigation(req)) {
      res.setStatus(303);
      res.setHeader('Location', outcome.ok ? safeRedirectTarget(req) : req.path);
      res.end();

      return true;
    }

    res.setStatus(outcome.ok ? (outcome.status ?? 200) : outcome.status);
    res.setHeader('Content-Type', 'application/json');
    res.send(
      JSON.stringify(outcome.ok && access ? await detailsThroughAccess(outcome.body, req, access) : outcome.body)
    );

    return true;
  };
};
