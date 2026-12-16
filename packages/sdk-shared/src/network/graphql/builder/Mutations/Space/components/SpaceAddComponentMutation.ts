/** Whether the component was declared. */
export type TSpaceAddComponentMutation = boolean;

const SpaceAddComponentMutation = /* GraphQL */ `
  mutation SpaceAddComponentMutation($environment: String!, $branch: String, $component: Json!, $from: Json) {
    SpaceAddComponent(environment: $environment, branch: $branch, component: $component, from: $from)
  }
`;

export default SpaceAddComponentMutation;
