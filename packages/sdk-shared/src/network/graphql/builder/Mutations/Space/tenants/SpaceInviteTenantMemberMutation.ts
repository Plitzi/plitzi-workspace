export type TSpaceInviteTenantMemberMutation = { SpaceInviteTenantMember: boolean };

const SpaceInviteTenantMemberMutation = /* GraphQL */ `
  mutation SpaceInviteTenantMemberMutation($id: String!, $email: String!, $role: String!) {
    SpaceInviteTenantMember(id: $id, email: $email, role: $role)
  }
`;

export default SpaceInviteTenantMemberMutation;
