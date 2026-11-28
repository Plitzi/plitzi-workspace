export type TSpaceDeleteTenantMutation = boolean;

const SpaceDeleteTenantMutation = /* GraphQL */ `
  mutation SpaceDeleteTenantMutation($id: String!) {
    SpaceDeleteTenant(id: $id)
  }
`;

export default SpaceDeleteTenantMutation;
