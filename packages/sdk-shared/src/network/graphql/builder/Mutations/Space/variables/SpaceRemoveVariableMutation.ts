const SpaceRemoveVariableMutation = /* GraphQL */ `
  mutation SpaceRemoveVariableMutation($environment: String!, $branch: String, $name: String!) {
    SpaceRemoveVariable(environment: $environment, branch: $branch, name: $name) {
      name
    }
  }
`;

export default SpaceRemoveVariableMutation;
