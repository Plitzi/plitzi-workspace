export type TSpaceDeleteTenantMutation = { SpaceDeleteTenant: boolean };

const SpaceDeleteTenantMutation = /* GraphQL */ `
  mutation SpaceDeleteTenantMutation($id: String!) {
    SpaceDeleteTenant(id: $id)
  }
`;

export default SpaceDeleteTenantMutation;
