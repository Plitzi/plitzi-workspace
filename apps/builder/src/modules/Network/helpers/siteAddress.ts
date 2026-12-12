/** Where spaces are served when the page that mounts the builder says nothing else: the cloud's. */
export const CLOUD_SPACES_DOMAIN = 'plitzi.app';

/**
 * A space's own address on this deployment — `https://<permanentUrl>.<spacesDomain>`, the cloud's domain unless the
 * page mounting the builder names another (`plitzi.local` on a machine) — and a page's path on it.
 */
export const siteAddressOf = (permanentUrl: unknown, spacesDomain?: string, path = ''): string =>
  `https://${typeof permanentUrl === 'string' && permanentUrl ? permanentUrl : 'subdomain'}.${spacesDomain || CLOUD_SPACES_DOMAIN}${path}`;
