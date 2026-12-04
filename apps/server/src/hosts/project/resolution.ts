import { TENANT_SLUG } from '@plitzi/sdk-shared/tenants';

import type { SpaceResolution } from '../../adapters/space';
import type { Environment } from '@plitzi/sdk-shared';

/** The one space a project serves: its id in every key the server keeps for it. */
export const PROJECT_SPACE_ID = 1;

/**
 * The project's space for a request's host, and the tenant the host names: a sub-domain of this machine
 * (`lola.localhost`) or of the address the project is reached at (`lola.salons.example`, from `PUBLIC_URL`), else a
 * tenant's own domain as its store keeps it (`findByDomain`: verified ones alone). A project deployed on its own domain
 * answered `lola.localhost` and nothing else — `lola.salons.example` was the space's front page, and a salon's own
 * domain was nobody's.
 */
export const projectResolution = async ({
  hostname,
  publicUrl,
  pluginNames,
  environment,
  findByDomain
}: {
  hostname: string;
  publicUrl: string | undefined;
  pluginNames: string[];
  environment: Environment;
  findByDomain?: (host: string) => Promise<string | undefined>;
}): Promise<SpaceResolution> => {
  const host = hostname.toLowerCase();
  const own = publicUrl ? new URL(publicUrl).hostname.toLowerCase() : undefined;
  const space = { spaceId: PROJECT_SPACE_ID, environment, pluginNames };
  for (const base of ['localhost', ...(own ? [own] : [])]) {
    if (host === base) {
      return space;
    }

    const label = host.endsWith(`.${base}`) ? host.slice(0, -base.length - 1) : undefined;
    if (label !== undefined) {
      return TENANT_SLUG.test(label) ? { ...space, tenantHint: { slug: label, addressedBy: 'subdomain' } } : space;
    }
  }

  const slug = findByDomain ? await findByDomain(host) : undefined;

  return slug ? { ...space, tenantHint: { slug, addressedBy: 'domain' } } : space;
};
