import type { SpaceTenant } from '../../../../../../types';

export type TSpaceUpdateTenantMutation = { SpaceUpdateTenant: SpaceTenant };

const SpaceUpdateTenantMutation = /* GraphQL */ `
  mutation SpaceUpdateTenantMutation($id: String!, $name: String, $status: String, $brand: Json) {
    SpaceUpdateTenant(id: $id, name: $name, status: $status, brand: $brand) {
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

export default SpaceUpdateTenantMutation;
