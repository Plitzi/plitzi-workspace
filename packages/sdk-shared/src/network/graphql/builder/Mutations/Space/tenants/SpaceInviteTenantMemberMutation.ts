export type TSpaceInviteTenantMemberMutation = boolean;

const SpaceInviteTenantMemberMutation = /* GraphQL */ `
  mutation SpaceInviteTenantMemberMutation($environment: String, $id: String!, $email: String!, $role: String!) {
    SpaceInviteTenantMember(environment: $environment, id: $id, email: $email, role: $role)
  }
`;

export default SpaceInviteTenantMemberMutation;
