export type TSpaceBranchUpdateMutation = number;

/** A branch brought up to the draft: what the draft changed since carried in; `choices` settles each conflict. */
const SpaceBranchUpdateMutation = /* GraphQL */ `
  mutation SpaceBranchUpdateMutation($name: String!, $choices: Json) {
    SpaceBranchUpdate(name: $name, choices: $choices)
  }
`;

export default SpaceBranchUpdateMutation;
