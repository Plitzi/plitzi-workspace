/** The ids, under their new names, of every element the rename touched — the one renamed plus everything repointed
 *  onto it. */
export type TSpaceRenameElementMutation = string[];

const SpaceRenameElementMutation = /* GraphQL */ `
  mutation SpaceRenameElementMutation($environment: String!, $branch: String, $elementId: String!, $id: String!) {
    SpaceRenameElement(environment: $environment, branch: $branch, elementId: $elementId, id: $id)
  }
`;

export default SpaceRenameElementMutation;
