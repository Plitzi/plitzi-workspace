import type { SpaceTenantDomainCheck } from '../../../../../../types';

export type TSpaceVerifyTenantDomainMutation = { SpaceVerifyTenantDomain: SpaceTenantDomainCheck };

const SpaceVerifyTenantDomainMutation = /* GraphQL */ `
  mutation SpaceVerifyTenantDomainMutation($id: String!, $domain: String!) {
    SpaceVerifyTenantDomain(id: $id, domain: $domain) {
      verified
      ownership {
        ok
        expected
        found
      }
      routing {
        ok
        expected
        found
      }
    }
  }
`;

export default SpaceVerifyTenantDomainMutation;
