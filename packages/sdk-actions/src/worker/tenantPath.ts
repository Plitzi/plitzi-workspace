import { TENANT_SLUG } from '@plitzi/sdk-shared/tenants';

/** `/<slug><path>`: a path the page of a tenant named by its path asks its host for. */
export const underTenantPath = (asked: string, path: string): boolean => {
  const slug = asked.endsWith(path) ? asked.slice(1, asked.length - path.length) : '';

  return slug !== '' && TENANT_SLUG.test(slug);
};
