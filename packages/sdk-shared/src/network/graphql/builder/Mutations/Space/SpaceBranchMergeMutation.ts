export type TSpaceBranchMergeMutation = number;

/**
 * A branch merged into the draft once approved; `choices` settles each conflict. `close: false` keeps it open, to go on
 * and merge again what it changes next.
 */
const SpaceBranchMergeMutation = /* GraphQL */ `
  mutation SpaceBranchMergeMutation($name: String!, $choices: Json, $close: Boolean) {
    SpaceBranchMerge(name: $name, choices: $choices, close: $close)
  }
`;

export default SpaceBranchMergeMutation;
