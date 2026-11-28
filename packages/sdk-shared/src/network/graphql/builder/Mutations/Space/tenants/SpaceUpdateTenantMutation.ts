import type { SpaceTenant } from '../../../../../../types';

export type TSpaceUpdateTenantMutation = SpaceTenant;

const SpaceUpdateTenantMutation = /* GraphQL */ `
  mutation SpaceUpdateTenantMutation($environment: String, $id: String!, $name: String, $status: String, $brand: Json) {
    SpaceUpdateTenant(environment: $environment, id: $id, name: $name, status: $status, brand: $brand) {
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
