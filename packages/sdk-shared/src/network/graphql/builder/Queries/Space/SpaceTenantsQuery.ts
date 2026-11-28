import type { SpaceTenant } from '../../../../../types';

export type TSpaceTenantsQuery = { SpaceTenants: { tenants: SpaceTenant[]; next: string | null } };

const SpaceTenantsQuery = /* GraphQL */ `
  query SpaceTenantsQuery($after: String, $limit: Int) {
    SpaceTenants(after: $after, limit: $limit) {
      tenants {
        id
        slug
        name
        status
        brand
        addresses
        domains {
          domain
          verified
          records {
            type
            name
            value
          }
        }
      }
      next
    }
  }
`;

export default SpaceTenantsQuery;
