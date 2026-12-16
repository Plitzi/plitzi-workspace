/** The id of the copy that replaced the instance. */
export type TSpaceDetachInstanceMutation = string;

const SpaceDetachInstanceMutation = /* GraphQL */ `
  mutation SpaceDetachInstanceMutation($environment: String!, $branch: String, $instanceId: String!) {
    SpaceDetachInstance(environment: $environment, branch: $branch, instanceId: $instanceId)
  }
`;

export default SpaceDetachInstanceMutation;
