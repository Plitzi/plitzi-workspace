import type { SpaceTenant } from '../../../../../../types';

export type TSpaceCreateTenantMutation = { SpaceCreateTenant: SpaceTenant };

const SpaceCreateTenantMutation = /* GraphQL */ `
  mutation SpaceCreateTenantMutation($slug: String!, $name: String!, $ownerEmail: String, $ownerRole: String) {
    SpaceCreateTenant(slug: $slug, name: $name, ownerEmail: $ownerEmail, ownerRole: $ownerRole) {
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
  }
`;

export default SpaceCreateTenantMutation;
