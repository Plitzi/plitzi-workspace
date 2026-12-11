export type TSpaceBranchMergeMutation = number;

/** A branch merged into the draft once approved; `choices` settles each conflict. */
const SpaceBranchMergeMutation = /* GraphQL */ `
  mutation SpaceBranchMergeMutation($name: String!, $choices: Json) {
    SpaceBranchMerge(name: $name, choices: $choices)
  }
`;

export default SpaceBranchMergeMutation;
