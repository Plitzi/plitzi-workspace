import type { SpaceTenant } from '../../../../../../types';

export type TSpaceAddTenantDomainMutation = SpaceTenant;

const SpaceAddTenantDomainMutation = /* GraphQL */ `
  mutation SpaceAddTenantDomainMutation($environment: String, $id: String!, $domain: String!) {
    SpaceAddTenantDomain(environment: $environment, id: $id, domain: $domain) {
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

export default SpaceAddTenantDomainMutation;
