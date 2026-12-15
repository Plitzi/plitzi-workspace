const SpaceAddVariableMutation = /* GraphQL */ `
  mutation SpaceAddVariableMutation(
    $environment: String!
    $branch: String
    $name: String!
    $category: String
    $type: String!
    $value: String
    $subValues: [SpaceVariableSubValueInput]
  ) {
    SpaceAddVariable(
      environment: $environment
      branch: $branch
      name: $name
      category: $category
      type: $type
      value: $value
      subValues: $subValues
    ) {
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

export default SpaceAddVariableMutation;
