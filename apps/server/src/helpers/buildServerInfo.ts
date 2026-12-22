import { requestOrigin } from '@plitzi/sdk-kernel/http';
import { sessionCookieParams, sessionHintCookieName } from '@plitzi/sdk-kernel/identity';
import { DEFAULT_SHARE_IMAGE } from '@plitzi/sdk-shared/schema';

import { embeddingOf } from './embedding';
import { googleFontsUrlOf } from '../core/http/stages/googleFonts';
import { cspModeOf } from '../modules/ssr/contentSecurityPolicy';

import type { SSRServerConfig } from '../types';
import type { SSRRequest } from '@plitzi/sdk-kernel/types';
import type { DocumentHeadDefaults, Server, ServerSSR, ServerTenant } from '@plitzi/sdk-shared';

const getEnvironment = (env: string = 'production', server?: Record<string, unknown>): Server => {
  switch (env) {
    case 'production': {
      // the sdk and builder already have prod config defined
      return server as Server;
    }

    case 'staging': {
      return {
        // Dashboard
        apiServer: 'https://api-stg.plitzi.com',
        ssrServer: 'https://ssr-stg.plitzi.com',
        // SDK
        serverUrl: 'https://server-stg.plitzi.com',
        websocketServer: 'wss://server-stg.plitzi.com',
        subscriptionServer: 'wss://server-stg.plitzi.com/subscriptions',
        ...server
      };
    }

    case 'development': {
      return {
        // Dashboard
        apiServer: 'https://api-dev.plitzi.com',
        ssrServer: 'https://ssr-dev.plitzi.com',
        // SDK
        serverUrl: 'https://server-dev.plitzi.com',
        websocketServer: 'wss://server-dev.plitzi.com',
        subscriptionServer: 'wss://server-dev.plitzi.com/subscriptions',
        ...server
      };
    }

    default:
      // Local `yarn start` fronts every role with the dev gateway on :443, so each tier is its own
      // sub-domain with no port and no path — the same shape as dev/stg/prod. SSR keeps its own
      // server (own TLS/http2) on :4000.
      return {
        // Dashboard
        apiServer: 'https://api.plitzi.local',
        ssrServer: 'https://ssr.plitzi.local',
        // SDK
        serverUrl: 'https://server.plitzi.local',
        websocketServer: 'wss://server.plitzi.local',
        subscriptionServer: 'wss://server.plitzi.local/subscriptions',
        ...server
      };
  }
};

/** What the head of a page that says nothing of itself is given here: the deployment's words, and the picture it makes. */
export const documentHeadOf = (req: SSRRequest, config: SSRServerConfig): DocumentHeadDefaults => {
  const { title, description } = req.ctx.spaceDeployment?.templateProps ?? {};

  return {
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
    ...(config.adapters.space?.shareImage ? { shareImage: DEFAULT_SHARE_IMAGE } : {})
  };
};

/**
 * The endpoints, the session and the location this render happens at.
 *
 * Synchronous, and takes the RSC bootstrap already resolved rather than resolving it: the only async thing here was
 * ever the `space.rscData` call, so the caller starting that read is also what decides whether it happens at all.
 */
export const buildServerInfo = (
  req: SSRRequest,
  config: SSRServerConfig,
  ssr: ServerSSR,
  tenant?: ServerTenant
): Partial<Server> => {
  // A tenant named by its path (`/acme`): the page's router is under it, and its address is the whole of it — the
  // request's path had it taken off before any route read it (`tenantPathStage`), the browser's never did.
  const basePath = req.ctx.spaceDeployment?.tenant?.basePath;
  const accessToken = req.query['access-token'];
  // The port included, as the browser's own `location.origin` has it: without it a page served on :4016 named itself
  // `http://127.0.0.1` on the server and `http://127.0.0.1:4016` once hydrated — a link built from it pointed nowhere
  // in the first paint, and the text built from it did not hydrate.
  const origin = requestOrigin(req) || `${req.protocol}://${req.hostname}`;
  const host = origin.slice(`${req.protocol}://`.length);
  const user = req.ctx.user;
  const { pageAuth } = config;
  const googleFontsUrl = googleFontsUrlOf(config);
  // Whether the SDK's Trusted Types policies clean what they are handed: only where the page's policy is enforced.
  const cspMode = cspModeOf(config.security, req.ctx.spaceDeployment);
  const embed = embeddingOf(req, config.security, req.ctx.spaceDeployment, origin);

  return getEnvironment(config.environment, {
    basePath: basePath ?? '/',
    requestUrl: req.url || '/',
    origin,
    /**
     * Complete enough to be the same object a browser hands the SDK, `origin` included.
     *
     * It used to carry the hostname and the path only, which reads as a location right up until something needs to
     * name THIS page from the server: a sign-in link that sends somebody back where they were had nothing to build
     * an absolute URL out of, so a space had to name its own address in a per-environment variable instead.
     */
    location: {
      origin,
      protocol: `${req.protocol}:`,
      host,
      hostname: req.hostname,
      pathname: basePath === undefined ? req.path || '/' : `${basePath}${req.path === '/' ? '' : req.path}`,
      search: req.search
    },
    authenticated: !!user,
    skipAuth: !!accessToken,
    // The token is handed over beside the details rather than buried in them: the SDK stores it as the session's
    // credential, so a hydrated page can authenticate its own requests and renew before it lapses instead of
    // discovering the expiry through a refused call.
    user: user
      ? {
          details: {
            id: user.id,
            username: user.username,
            email: user.email,
            verified: user.verified,
            permissions: user.permissions,
            roles: user.roles
          },
          accessToken: user.token,
          expiresAt: user.expiresAt
        }
      : undefined,
    // The hint cookie's name depends on the host the page was asked for, so it is named here, per request.
    auth: pageAuth
      ? {
          ...pageAuth,
          sessionHintCookie: sessionHintCookieName(sessionCookieParams(req, config.authCookie))
        }
      : undefined,
    // The fonts' addresses, as the page's head was written with them: the SDK writes the same head once it runs, and a
    // URL that differs by a prefix is the same face fetched twice.
    ...(config.fonts?.baseUrl ? { fontsBaseUrl: config.fonts.baseUrl } : {}),
    ...(googleFontsUrl === undefined ? {} : { googleFontsUrl }),
    ...(cspMode === undefined ? {} : { cspMode }),
    ...(tenant ? { tenant } : {}),
    ...(embed ? { embed } : {}),
    documentHead: documentHeadOf(req, config),
    ssr
  });
};
