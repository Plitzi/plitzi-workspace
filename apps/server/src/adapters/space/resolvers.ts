import { TENANT_SLUG } from '@plitzi/sdk-shared/tenants';

import { isRefusal, refuse } from './types';

import type { SpaceRefusal, SpaceResolution, SpaceResolver } from './types';
import type { Grant, GrantOptions, GrantResult } from '@plitzi/sdk-kernel/identity';
import type { SSRCredential, SSRDeploymentSecurity, SSRRequest } from '@plitzi/sdk-kernel/types';
import type { Environment } from '@plitzi/sdk-shared';

/**
 * Did this request even try to present a credential?
 *
 * Not "is the credential good" — that is `resolveGrant`'s answer, and asking it of every anonymous visitor who
 * lands on a first-party host would turn them all into 403s. This is the gate before it, and it is also what marks
 * a request as un-cacheable: the shared resolution cache is keyed by host, and a request carrying a credential can
 * resolve to a different space than the same host without one.
 */
export const presentsCredential = (req: SSRRequest): boolean =>
  Boolean(req.query['access-token']) || Boolean(req.headers.authorization);

/** What a deployment row has to be able to say. Anything else on your row stays yours. */
export interface DeploymentRow {
  spaceId: number;
  environment?: Environment;
  revision?: number | null;
  /** The password on the domain, when its owner put one on it. */
  credential?: SSRCredential;
  /** `false` refuses the request outright. A domain that is not proven is not a domain this space answers on. */
  verified?: boolean;
  /** What the domain's pages are held to, where its owner chose (`SSRDeploymentSecurity`). */
  security?: SSRDeploymentSecurity;
}

/** A row a resolver found, as the resolution it makes: refused when its domain is not proven. */
const resolutionOf = (row: DeploymentRow): SpaceResolution | SpaceRefusal => {
  if (row.verified === false) {
    return refuse(404, 'Domain not verified');
  }

  const { spaceId, environment, credential, security } = row;

  return {
    spaceId,
    ...(environment ? { environment } : {}),
    // A null revision follows the environment — its latest revision, or the draft for `main` — which is what 0 says
    // here (`SpaceRevision`). They arrive as different values from a nullable column and mean the same thing.
    revision: row.revision ?? 0,
    ...(credential ? { credentials: [credential] } : {}),
    ...(security ? { security } : {})
  };
};

/**
 * The ordinary case: a custom domain someone pointed at this server, resolved through a row that says it was
 * verified. Returns nothing when the domain is unknown, so a later resolver still gets a turn.
 */
export const verifiedDomain = (find: (domain: string) => Promise<DeploymentRow | undefined>): SpaceResolver => {
  return async (req: SSRRequest) => {
    const row = await find(req.hostname);

    return row ? resolutionOf(row) : undefined;
  };
};

/**
 * A tenant's own domain (`acme.example`), in a space that serves many tenants: the row says which space and which
 * tenant, and whether the domain is proven. The tenant is read after, as for any address.
 */
export const tenantDomain = (
  find: (domain: string) => Promise<(DeploymentRow & { tenantSlug: string }) | undefined>
): SpaceResolver => {
  return async (req: SSRRequest) => {
    const row = await find(req.hostname);
    if (!row) {
      return undefined;
    }

    const resolution = resolutionOf(row);

    return isRefusal(resolution)
      ? resolution
      : { ...resolution, tenantHint: { slug: row.tenantSlug, addressedBy: 'domain' } };
  };
};

/**
 * A product's own wildcard (`*.app.example`): `acme.app.example` is the tenant `acme` of the space that proved the
 * wildcard. One label below it, never more — `a.b.app.example` names nothing, or anybody could mint an address.
 */
export const tenantWildcard = (find: (wildcard: string) => Promise<DeploymentRow | undefined>): SpaceResolver => {
  return async (req: SSRRequest) => {
    const dot = req.hostname.indexOf('.');
    const label = dot > 0 ? req.hostname.slice(0, dot) : '';
    const parent = req.hostname.slice(dot + 1);
    if (!TENANT_SLUG.test(label) || !parent.includes('.')) {
      return undefined;
    }

    const row = await find(`*.${parent}`);
    if (!row) {
      return undefined;
    }

    const resolution = resolutionOf(row);

    return isRefusal(resolution)
      ? resolution
      : { ...resolution, tenantHint: { slug: label, addressedBy: 'subdomain' } };
  };
};

export interface WildcardSubdomainOptions {
  /** The domain the sub-domains hang off, with or without a leading dot — `plitzi.app` or `.plitzi.app`. */
  suffix: string;
  /**
   * The slug IS the sub-domain. Return nothing for a slug that names no space. A space's own Content-Security-Policy mode goes in
   * `security` (`cspMode`); the rest of it is the domain's, and this one is the deployment's own. Its `credential` is who may see
   * the address — a password its owner put on it, asked by the basic-auth stage as on any domain of its own — when the
   * deployment keeps one for it.
   */
  find: (slug: string) => Promise<
    | {
        spaceId: number;
        environment?: Environment;
        security?: Pick<SSRDeploymentSecurity, 'cspMode'>;
        credential?: SSRCredential;
      }
    | undefined
  >;
}

/**
 * Every space reachable at `<slug>.example.com` without anybody configuring a domain for it.
 *
 * The point is that it needs no per-space row: the sub-domain is the identifier, so a space is publishable the
 * moment it exists. It always resolves the live snapshot — a free preview domain that served a pinned revision
 * would be a second thing to deploy to.
 */
export const wildcardSubdomain = ({ suffix, find }: WildcardSubdomainOptions): SpaceResolver => {
  const dotted = suffix.startsWith('.') ? suffix : `.${suffix}`;

  return async (req: SSRRequest) => {
    if (!req.hostname.endsWith(dotted)) {
      return undefined;
    }

    const slug = req.hostname.slice(0, -dotted.length);
    // A dot left in the slug means this is a deeper sub-domain, not one of ours: `a.b.example.com` is not the
    // space `a.b`, and treating it as one would let anybody mint a hostname that resolves to somebody's space.
    if (!slug || slug.includes('.')) {
      return undefined;
    }

    // `<tenant>--<space>`: a tenant of a space that serves many, one label, so the wildcard's certificate covers it. A
    // slug never holds `--`; a space whose own slug does is still found by the whole label.
    const separator = slug.indexOf('--');
    const tenantSlug = separator > 0 ? slug.slice(0, separator) : undefined;
    const tenantSpace =
      tenantSlug !== undefined && TENANT_SLUG.test(tenantSlug) ? await find(slug.slice(separator + 2)) : undefined;
    const space = tenantSpace ?? (await find(slug));
    if (!space) {
      return undefined;
    }

    const { credential, ...found } = space;

    return {
      ...found,
      revision: 0,
      ...(credential ? { credentials: [credential] } : {}),
      ...(tenantSpace && tenantSlug !== undefined ? { tenantHint: { slug: tenantSlug, addressedBy: 'subdomain' } } : {})
    };
  };
};

export interface AuthoringPreviewOptions {
  /** The hosts this deployment owns. A credential presented anywhere else is not an authoring session. */
  hosts: string[];
  /** Usually `auth.identity.resolveGrant`. */
  resolveGrant: (req: SSRRequest, options: GrantOptions) => Promise<GrantResult>;
  /** Confirms the space exists and is readable. Return nothing and the request is a 404. */
  find: (spaceId: number) => Promise<{ spaceId: number; environment?: Environment } | undefined>;
  /** Overrides what counts as "tried to present a credential". Defaults to {@link presentsCredential}. */
  presented?: (req: SSRRequest) => boolean;
  /**
   * Whether the person behind a request presenting the space's PUBLIC key is one of its authors — a session with a role
   * on the space, say. Without it, only a secret credential (`agent`, `host`) is an author's.
   */
  isAuthor?: (req: SSRRequest, grant: Grant) => Promise<boolean>;
}

/**
 * An author looking at their own space through a builder, rather than a visitor being served.
 *
 * Put this FIRST. It engages only when a credential is presented on a host this deployment owns, and once it has,
 * a bad credential is a refusal rather than a fall-through — a request that tried to act for a space and failed
 * must not then be served as an anonymous visitor of whatever else that host resolves to.
 *
 * `skipOrigin` is deliberate: a preview is loaded as a document, and a top-level navigation carries no `Origin`.
 * It does not skip the domain binding, which is the part that matters.
 *
 * The space's PUBLIC key (`render`) is in every published page: presented alone it names the space — a tool's page (a
 * thumbnail, a journey) opens with it, and a draft it carries is what makes it a preview — but it is a visit, metered as
 * one. An author's render is the one `isAuthor` vouches for: held as `authoring`, a copied key would serve anyone the
 * space unmetered from a host of this deployment.
 */
export const authoringPreview = ({
  hosts,
  resolveGrant,
  find,
  presented = presentsCredential,
  isAuthor
}: AuthoringPreviewOptions): SpaceResolver => {
  return async (req: SSRRequest) => {
    if (!hosts.includes(req.hostname) || !presented(req)) {
      return undefined;
    }

    const result = await resolveGrant(req, { skipOrigin: true });
    if (!result.ok) {
      return refuse(403, 'Access Not Authorized');
    }

    const space = await find(result.grant.spaceId);
    if (!space) {
      return refuse(404, 'Space not found');
    }

    // `authoring` is what keeps metering off an author editing their own work. It cannot be inferred downstream:
    // a space's free preview sub-domain serves the same live environment to the public, so "which environment"
    // cannot tell an author from a visitor. Only the resolver knows, which is why it says so.
    const authoring = result.grant.scope !== 'render' || ((await isAuthor?.(req, result.grant)) ?? false);

    return { ...space, revision: 0, ...(authoring ? { authoring: true } : {}) } satisfies SpaceResolution;
  };
};

const ENVIRONMENTS: readonly Environment[] = ['main', 'production', 'staging', 'development'];

const isEnvironment = (value: string | undefined): value is Environment =>
  value !== undefined && (ENVIRONMENTS as readonly string[]).includes(value);

export interface RenderGrantOptions {
  /** Usually `auth.identity.resolveGrant`. */
  resolveGrant: (req: SSRRequest, options: GrantOptions) => Promise<GrantResult>;
  /** Confirms the space exists. Return nothing and the request is a 404. */
  find: (spaceId: number) => Promise<{ spaceId: number; environment?: Environment } | undefined>;
  /**
   * The revision a site published as files serves, asked when the page names none: the page's own domain (the
   * request's `Origin`) is a target of the space, pointed at a revision of the environment the page names — so a
   * publish to it is a pointer move, as on a domain the page server answers. Nothing, and the
   * environment's latest is served.
   */
  served?: (spaceId: number, originHost: string, environment: Environment) => Promise<number | undefined>;
}

const originHostOf = (req: SSRRequest): string | undefined => {
  const origin = req.headers.origin;
  if (typeof origin !== 'string') {
    return undefined;
  }

  try {
    return new URL(origin).hostname;
  } catch {
    return undefined;
  }
};

/**
 * A page that renders the space itself — a site published as files, an embed, the desktop app — asking for it with the
 * space's public `render` credential, from wherever it is served.
 *
 * Put this BEFORE `authoringPreview`: an author's credential is not this one's, and goes on to it. Only the
 * credential in `Authorization`, which a page's `fetch` sends: one in the address (`?access-token`) is a page opened
 * by a tool — a screenshot, a journey — and stays what it was. The grant is checked with the page's `Origin` and the
 * host it was presented on, as every browser credential is; it names the space, and the request the environment and
 * revision — when it names none, the one its page's domain is published at (`served`), or the live one.
 */
export const renderGrant = ({ resolveGrant, find, served }: RenderGrantOptions): SpaceResolver => {
  return async (req: SSRRequest) => {
    if (!req.headers.authorization) {
      return undefined;
    }

    const result = await resolveGrant(req, { host: req.hostname });
    if (!result.ok || result.grant.scope !== 'render') {
      return undefined;
    }

    const space = await find(result.grant.spaceId);
    if (!space) {
      return refuse(404, 'Space not found');
    }

    const asked = req.query.environment;
    if (asked && !isEnvironment(asked)) {
      return refuse(
        400,
        `No environment "${asked}": ask for one of ${ENVIRONMENTS.join(', ')}, or none for the live one`
      );
    }

    const environment = isEnvironment(asked) ? asked : (space.environment ?? 'main');
    const named = Number(req.query.revision);
    const originHost = originHostOf(req);
    const revision =
      Number.isInteger(named) && named > 0
        ? named
        : served && originHost && environment !== 'main'
          ? ((await served(space.spaceId, originHost, environment)) ?? 0)
          : 0;

    return {
      spaceId: space.spaceId,
      environment,
      revision,
      grantOrigins: result.grant.origins
    } satisfies SpaceResolution;
  };
};

/** A space this server always serves, whatever the host — a single-space deployment, or the last word in a chain. */
export const fixedSpace = (resolution: SpaceResolution): SpaceResolver => {
  return () => Promise.resolve(resolution);
};
