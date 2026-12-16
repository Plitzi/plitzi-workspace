const SpaceUpdateVariableMutation = /* GraphQL */ `
  mutation SpaceUpdateVariableMutation($environment: String!, $branch: String, $variable: Json!) {
    SpaceUpdateVariable(environment: $environment, branch: $branch, variable: $variable) {
      name
      category
      type
      value
      subValues {
        when
        value
      }
    }
  }
`;

export default SpaceUpdateVariableMutation;
