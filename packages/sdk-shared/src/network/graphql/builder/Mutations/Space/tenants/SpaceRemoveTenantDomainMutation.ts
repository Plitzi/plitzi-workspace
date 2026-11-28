export type TSpaceRemoveTenantDomainMutation = { SpaceRemoveTenantDomain: boolean };

const SpaceRemoveTenantDomainMutation = /* GraphQL */ `
  mutation SpaceRemoveTenantDomainMutation($id: String!, $domain: String!) {
    SpaceRemoveTenantDomain(id: $id, domain: $domain)
  }
`;

export default SpaceRemoveTenantDomainMutation;
