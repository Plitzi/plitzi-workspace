export type TSpaceDeleteTenantMutation = boolean;

const SpaceDeleteTenantMutation = /* GraphQL */ `
  mutation SpaceDeleteTenantMutation($environment: String, $id: String!) {
    SpaceDeleteTenant(environment: $environment, id: $id)
  }
`;

export default SpaceDeleteTenantMutation;
