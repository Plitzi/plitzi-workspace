export type TSpaceBranchRemoveMutation = boolean;

/** A branch removed, with its changes. */
const SpaceBranchRemoveMutation = /* GraphQL */ `
  mutation SpaceBranchRemoveMutation($name: String!) {
    SpaceBranchRemove(name: $name)
  }
`;

export default SpaceBranchRemoveMutation;
