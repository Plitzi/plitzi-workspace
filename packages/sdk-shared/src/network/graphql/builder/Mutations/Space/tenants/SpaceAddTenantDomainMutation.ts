import type { SpaceTenant } from '../../../../../../types';

export type TSpaceAddTenantDomainMutation = { SpaceAddTenantDomain: SpaceTenant };

const SpaceAddTenantDomainMutation = /* GraphQL */ `
  mutation SpaceAddTenantDomainMutation($id: String!, $domain: String!) {
    SpaceAddTenantDomain(id: $id, domain: $domain) {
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

export default SpaceAddTenantDomainMutation;
