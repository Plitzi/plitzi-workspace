import type { SpaceTenantDomainCheck } from '../../../../../../types';

export type TSpaceVerifyTenantDomainMutation = SpaceTenantDomainCheck;

const SpaceVerifyTenantDomainMutation = /* GraphQL */ `
  mutation SpaceVerifyTenantDomainMutation($environment: String, $id: String!, $domain: String!) {
    SpaceVerifyTenantDomain(environment: $environment, id: $id, domain: $domain) {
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
