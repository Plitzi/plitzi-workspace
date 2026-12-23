export type TSpaceBranchMergeMutation = number;

/**
 * A branch merged into the draft once approved, with no conflict: an update settles those. `close: false` keeps it open,
 * to go on and merge again what it changes next.
 */
const SpaceBranchMergeMutation = /* GraphQL */ `
  mutation SpaceBranchMergeMutation($name: String!, $close: Boolean) {
    SpaceBranchMerge(name: $name, close: $close)
  }
`;

export default SpaceBranchMergeMutation;
