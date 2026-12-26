export type TSpaceBranchMergeMutation = number;

/**
 * A branch merged into the draft once approved, with no conflict: an update settles those. `close: false` keeps it open,
 * to go on and merge again what it changes next. `despiteTests`: why it goes on with its tests not passing.
 */
const SpaceBranchMergeMutation = /* GraphQL */ `
  mutation SpaceBranchMergeMutation($name: String!, $close: Boolean, $despiteTests: String) {
    SpaceBranchMerge(name: $name, close: $close, despiteTests: $despiteTests)
  }
`;

export default SpaceBranchMergeMutation;
