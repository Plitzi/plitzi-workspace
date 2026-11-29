import { brandOf, headFieldOf } from './brand';

import type { TenantsContract } from './contract';
import type { SpaceIdentity } from '../schema/pageHead';

/**
 * What a tenant's pages say of themselves in the head — the tab's icon, the picture a link shows, the site's name —
 * the space's identity with the tenant's brand over it, as the contract says (`head: 'icon' | 'image' | 'title'`), and
 * the tenant's name as the site's when no field is the title. One answer for the page server that writes the head and
 * the SDK that keeps it as the visitor moves.
 */
export const tenantIdentity = (
  identity: SpaceIdentity,
  contract: TenantsContract | undefined,
  tenant: { name: string; brand: Readonly<Record<string, unknown>>; features?: readonly string[] } | undefined
): SpaceIdentity => {
  if (!tenant || !contract) {
    return identity;
  }

  const brand = brandOf(contract, tenant.brand, tenant.features ?? []);
  const valueOf = (head: 'icon' | 'image' | 'title'): string | undefined => {
    const field = headFieldOf(contract, head);

    return field === undefined ? undefined : brand[field];
  };
  const icon = valueOf('icon');
  const image = valueOf('image');

  return {
    ...identity,
    siteName: valueOf('title') ?? tenant.name,
    ...(icon === undefined ? {} : { favicon: icon }),
    ...(image === undefined ? {} : { shareImage: image })
  };
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The tenant a page was asked for, as the `tenant` source holds it (`runtime.sources.tenant`) — none where it is empty. */
export const tenantOfSource = (
  value: unknown
): { name: string; brand: Record<string, unknown>; features: string[] } | undefined =>
  isObject(value) && typeof value.name === 'string' && isObject(value.brand)
    ? {
        name: value.name,
        brand: value.brand,
        features: Array.isArray(value.features)
          ? value.features.filter((each): each is string => typeof each === 'string')
          : []
      }
    : undefined;
