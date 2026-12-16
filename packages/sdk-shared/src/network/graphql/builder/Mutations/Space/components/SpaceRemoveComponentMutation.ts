/** Whether the component was removed. */
export type TSpaceRemoveComponentMutation = boolean;

const SpaceRemoveComponentMutation = /* GraphQL */ `
  mutation SpaceRemoveComponentMutation($environment: String!, $branch: String, $componentId: String!) {
    SpaceRemoveComponent(environment: $environment, branch: $branch, componentId: $componentId)
  }
`;

export default SpaceRemoveComponentMutation;
