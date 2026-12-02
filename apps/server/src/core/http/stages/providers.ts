import { createSocialAuth } from '../../auth/oauth';
import { createSocialAuthRouteHandlers } from '../../handlers/socialRouteHandlers';

import type { Auth, AuthSettings } from '../../auth/createAuth';
import type { UsersProviders } from '../../auth/users';
import type { RedirectResponse } from '../../handlers/types';
import type { SSRContext } from '../pageContext';
import type { Stage } from '@plitzi/sdk-kernel/http';

/**
 * Signing in through a provider, served by the page server itself (`adapters.users.providers`): the providers there
 * are, a flow started and completed, an organization's own sign-on found by address, and the landing after it. The
 * flows are the ones a host of its own mounts (`mountSocialAuthRoutes`); this serves them on the pipeline, and a
 * session made at the end is the deployment's own (`auth.api.issueSession`).
 */
export const createProvidersStage = (
  auth: Auth,
  providers: UsersProviders,
  settings: Pick<AuthSettings, 'secret' | 'redirects'>
): Stage<SSRContext> => {
  const { credentials = {}, custom, linkAccount, resolveProvider, providerForEmail } = providers;
  const callbackBaseUrl = settings.redirects?.callbackBaseUrl;
  if (!callbackBaseUrl && Object.values(credentials).some(given => given?.clientId)) {
    throw new Error(
      'adapters.users.providers needs auth.redirects.callbackBaseUrl: the public address of this server, which each ' +
        `provider sends the browser back to (<callbackBaseUrl>${auth.basePath}/<provider>/callback)`
    );
  }

  const social = createSocialAuth({
    config: {
      secret: settings.secret,
      defaultRedirect: settings.redirects?.default ?? '/',
      // This server's own address is always somewhere a flow may land.
      allowedRedirects: [
        ...(settings.redirects?.allowed ?? []),
        ...(callbackBaseUrl ? [new URL(callbackBaseUrl).origin] : [])
      ],
      ...(callbackBaseUrl ? { callbackBaseUrl } : {})
    },
    adapters: {
      linkAccount,
      ...(resolveProvider ? { resolveProvider } : {}),
      ...(providerForEmail ? { providerForEmail } : {})
    },
    providers: credentials,
    ...(custom ? { customProviders: custom } : {})
  });
  const routes = createSocialAuthRouteHandlers({
    social,
    cookies: auth.cookies,
    issueSession: userId => auth.api.issueSession(userId)
  });

  /** A route's path (`/:provider/login`) as the path asked matches it, with the provider it names. */
  const matched = (path: string): { route: (typeof routes)[number]; provider?: string } | undefined => {
    for (const route of routes) {
      const pattern = new RegExp(`^${route.path.replace(':provider', '([a-z0-9][a-z0-9_-]*)')}$`, 'i');
      const found = pattern.exec(path);
      if (found) {
        return { route, ...(found[1] ? { provider: found[1] } : {}) };
      }
    }

    return undefined;
  };

  return async ({ req, res }) => {
    if (req.method !== 'GET' || !req.path.startsWith(`${auth.basePath}/`)) {
      return false;
    }

    const found = matched(req.path.slice(auth.basePath.length));
    if (!found) {
      return false;
    }

    const response: RedirectResponse = {
      setHeader: (name, value) => res.setHeader(name, value),
      // What a second cookie is written beside: the flow's state and a session are each a `Set-Cookie` of their own.
      headers: res.headers,
      status: code => {
        res.setStatus(code);

        return response;
      },
      json: body => {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        res.send(JSON.stringify(body));
      },
      redirect: url => {
        res.setStatus(302);
        res.setHeader('Location', url);
        res.end();
      }
    };

    await found.route.handle(
      {
        headers: req.headers,
        hostname: req.hostname,
        query: req.query,
        path: req.path,
        method: req.method,
        ...(found.provider ? { params: { provider: found.provider } } : {})
      },
      response
    );

    return true;
  };
};
