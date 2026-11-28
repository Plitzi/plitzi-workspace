export type TSpaceRemoveTenantDomainMutation = boolean;

const SpaceRemoveTenantDomainMutation = /* GraphQL */ `
  mutation SpaceRemoveTenantDomainMutation($environment: String, $id: String!, $domain: String!) {
    SpaceRemoveTenantDomain(environment: $environment, id: $id, domain: $domain)
  }
`;

export default SpaceRemoveTenantDomainMutation;
