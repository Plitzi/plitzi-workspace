import type { SpaceTenant } from '../../../../../../types';

export type TSpaceUpdateTenantMutation = SpaceTenant;

const SpaceUpdateTenantMutation = /* GraphQL */ `
  mutation SpaceUpdateTenantMutation(
    $environment: String
    $id: String!
    $name: String
    $status: String
    $brand: Json
    $plan: String
  ) {
    SpaceUpdateTenant(environment: $environment, id: $id, name: $name, status: $status, brand: $brand, plan: $plan) {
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
  }
`;

export default SpaceUpdateTenantMutation;
