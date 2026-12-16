/** Whether the declaration was changed. */
export type TSpaceUpdateComponentMutation = boolean;

const SpaceUpdateComponentMutation = /* GraphQL */ `
  mutation SpaceUpdateComponentMutation(
    $environment: String!
    $branch: String
    $componentId: String!
    $declaration: Json!
  ) {
    SpaceUpdateComponent(
      environment: $environment
      branch: $branch
      componentId: $componentId
      declaration: $declaration
    )
  }
`;

export default SpaceUpdateComponentMutation;
