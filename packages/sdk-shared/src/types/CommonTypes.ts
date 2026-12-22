import type { User } from './AuthTypes';
import type { RealtimeTransport } from './RealtimeTypes';
import type { Schema } from './SchemaTypes';
import type { SSRRscData } from './ServerAdapterTypes';
import type { SSRRenderResult } from './ServerTypes';
import type { TenantBrand } from '../tenants/brand';

export type Environment = 'production' | 'staging' | 'development' | 'main';

export type Server<T extends Record<string, unknown> = Record<string, unknown>> = {
  apiServer: string;
  ssrServer: string;
  basePath?: string;
  host?: string;
  domain?: string;
  /**
   * Where this deployment serves its spaces, each at `<permanentUrl>.<spacesDomain>`: `plitzi.app` in the cloud,
   * `plitzi.local` on a machine. Absent, the cloud's (`siteAddressOf`).
   */
  spacesDomain?: string;
  requestUrl?: string;
  serverUrl: string;
  /**
   * Where this deployment serves the font files a space uploaded — a CDN prefix in the cloud, a path on the page
   * server when it keeps them itself.
   *
   * Configuration rather than something to derive: a manifest holds store-relative paths precisely so that the
   * origin is the deployment's answer, and an editor guessing it from the SSR host would address the CDN's files
   * on the wrong origin. Absent means `/fonts` on whatever origin is rendering.
   */
  fontsBaseUrl?: string;
  /**
   * Where this deployment serves the space's Google families from, in Google's own layout (`<url>/css2?family=…`):
   * the page server's mirror. Absent means Google itself — a page the SDK renders with no page server behind it.
   */
  googleFontsUrl?: string;
  /**
   * The page's Content-Security-Policy as its server sent it (`SSRPageSecurityConfig.cspMode`): `'enforce'`, and the SDK's Trusted
   * Types policies clean what an author or the data wrote before it is put in the page; anything else, they pass it on.
   */
  cspMode?: 'report-only' | 'enforce';
  /**
   * Said by the server that wrote this page's document, head included: the SDK then keeps that head as the visitor
   * moves (`PageHead`), a page with its SEO off too, with what a page that says nothing is given — the deployment's own
   * title and description, and the picture it makes of the space. Absent, a page with its SEO off leaves the document's
   * head alone: it may be an application's.
   */
  documentHead?: DocumentHeadDefaults;
  /**
   * Set by the server that rendered this page for an iframe (`Sec-Fetch-Dest: iframe`) it lets frame it: the sites that
   * may (`frame-ancestors`, `'self'` as this page's origin). The page is `navigation.embedded`, tells the one framing it
   * how tall it is, and `hostAction` tells it what happened — only a site of these. Absent, the page is a page.
   */
  embed?: { origins: string[] };
  websocketServer: string;
  subscriptionServer: string;
  /**
   * Where this deployment's MCP server answers, `/mcp` included: what an agent is added with to work on a space as a
   * collaborator (the builder's Claude panel). Absent where the host runs none.
   */
  mcpServer?: string;
  location?: Location;
  authenticated?: boolean;
  skipAuth?: boolean;
  user?: {
    details?: User;
    accessToken?: string | Promise<string>;
    /** Unix seconds the session token dies at, so a hydrated page schedules its renewal without decoding anything. */
    expiresAt?: number;
  };
  /**
   * How the server that rendered this page signs people in — see {@link ServerAuth}. Absent when it serves no
   * sign-in of its own, and then only what the space declares counts.
   */
  auth?: ServerAuth;
  ssr?: ServerSSR;
  /**
   * The tenant this page was asked for, in a space that serves many — named by where the request arrived,
   * never by the page. `brand` is every field of the space's contract, the tenant's value or its default: the brand is
   * what the tenant's visitors are shown, all of it. Absent everywhere else.
   */
  tenant?: ServerTenant;
} & T;

/**
 * A tenant as its pages read it (`{{ tenant.name }}`, `{{ tenant.brand.logo }}`), with its plan and what that includes
 * (`{{ 'payments' in tenant.features }}`) where the space sells its tenants plans.
 */
export type ServerTenant = {
  id: string;
  slug: string;
  name: string;
  brand: TenantBrand;
  plan?: string;
  features?: string[];
};

/**
 * The sign-in a page server serves, in the terms of the space settings it stands in for: a space that declares no
 * `userProvider` signs in here, with nothing to declare. Whatever a space does declare wins, and a space that names
 * another provider ignores this entirely — it describes a different backend.
 */
export type ServerAuth = Required<Pick<Schema['settings'], 'userProvider' | 'loginUrl'>> &
  Pick<Schema['settings'], 'userUrl' | 'refreshUrl' | 'logoutUrl' | 'revokeUrl' | 'mfaUrl' | 'sessionHintCookie'>;

/** What the rendering server hands over for THIS render, consumed once at the SDK root and not read from here again:
 *  the RSC bootstrap is projected into the store (`rsc`), which is where the live payload lives from then on. The
 *  rest of `Server` is long-lived configuration — endpoints, session — and stays readable anywhere. */
export type ServerSSR = {
  /** Path where this origin answers RSC refreshes. Published only by a server that actually mounts the endpoint, so
   *  its absence is what tells a client-only render (embed, builder, offline widget) not to fetch. */
  rscPath?: string;
  /** The payload that server already resolved for this page, so the first render costs no request. */
  rscData?: SSRRscData;
  /** Where this page runs server actions and a provider's writes: a path on its own origin, or an address on another
   *  (`action.origin`), called with the visitor's cookies either way. Published only by a server that mounts the
   *  endpoint: its absence is what tells a client flow that a `serverAction` step has nowhere to run, rather than
   *  letting it fail per click. A static export publishes nothing here and the step reports itself inert. */
  actionPath?: string;
  /** Path where this origin's realtime channels answer. Published only by a server that mounts them: its absence is
   *  what keeps a `channel` element closed in the builder, an embed or a static export. */
  realtimePath?: string;
  /** How pages connect to them — a stream (`sse`, when absent) or a socket (`websocket`). */
  realtimeTransport?: RealtimeTransport;
  /**
   * What names the space on those endpoints, for a page that renders it itself with its `render` key and asks a server
   * of another origin (`/_plitzi/space.json`): sent as `Authorization: Bearer` on each call, since that host's own
   * space is another. Absent where the page is the server's own, whose host names its space.
   */
  credential?: string;
  /** Channel the SSR render writes its response into (status, redirect). Server-side only and by reference: it never
   *  crosses to the browser, and nothing subscribes to it. */
  renderResult?: SSRRenderResult;
};

export type RenderMode = 'raw' | 'iframe' | 'shadow' | 'widget';

/** What the page's server puts in the head of a page that says nothing of itself: the deployment's, in every page. */
export type DocumentHeadDefaults = {
  title?: string;
  description?: string;
  /** Where it answers the picture it makes of the space (`DEFAULT_SHARE_IMAGE`). */
  shareImage?: string;
};
