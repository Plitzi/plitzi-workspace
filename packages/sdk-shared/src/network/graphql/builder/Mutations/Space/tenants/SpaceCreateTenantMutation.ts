import type { SpaceTenant } from '../../../../../../types';

export type TSpaceCreateTenantMutation = SpaceTenant;

const SpaceCreateTenantMutation = /* GraphQL */ `
  mutation SpaceCreateTenantMutation(
    $environment: String
    $slug: String!
    $name: String!
    $ownerEmail: String
    $ownerRole: String
  ) {
    SpaceCreateTenant(
      environment: $environment
      slug: $slug
      name: $name
      ownerEmail: $ownerEmail
      ownerRole: $ownerRole
    ) {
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

export default SpaceCreateTenantMutation;
