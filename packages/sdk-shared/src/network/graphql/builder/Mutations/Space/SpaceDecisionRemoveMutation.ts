/** The id of the decision removed. */
export type TSpaceDecisionRemoveMutation = string;

/** A decision removed from the space. */
const SpaceDecisionRemoveMutation = /* GraphQL */ `
  mutation SpaceDecisionRemoveMutation($id: String!) {
    SpaceDecisionRemove(id: $id)
  }
`;

export default SpaceDecisionRemoveMutation;
