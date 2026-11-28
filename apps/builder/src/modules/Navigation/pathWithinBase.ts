/**
 * The address a page is matched by: inside where the builder is mounted (`server.basePath`, `/spaces/<space>/update`).
 * Under its own router that `basename` took it off already; under the host's — the dashboard's, which mounts no
 * basename — the location still carries it, and the routes (relative, as a business's router reads them) matched
 * only the 404 page.
 */
export const pathWithinBase = (pathname: string, basePath: string | undefined): string => {
  const base = (basePath ?? '').replace(/\/+$/, '');
  if (!base || (pathname !== base && !pathname.startsWith(`${base}/`))) {
    return pathname;
  }

  return pathname.slice(base.length) || '/';
};
