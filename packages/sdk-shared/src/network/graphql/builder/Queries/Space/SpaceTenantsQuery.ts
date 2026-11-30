import type { SpaceTenant } from '../../../../../types';

export type TSpaceTenantsQuery = { SpaceTenants: { tenants: SpaceTenant[]; next: string | null } };

const SpaceTenantsQuery = /* GraphQL */ `
  query SpaceTenantsQuery($environment: String, $status: String, $after: String, $limit: Int) {
    SpaceTenants(environment: $environment, status: $status, after: $after, limit: $limit) {
      tenants {
        id
        slug
        name
        status
        brand
        plan
        features
        seats
        billing {
          provider
          plan
          status
          renewsAt
          endsAt
          overdueSince
          seats
        }
        suspension {
          reason
          note
          at
        }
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
