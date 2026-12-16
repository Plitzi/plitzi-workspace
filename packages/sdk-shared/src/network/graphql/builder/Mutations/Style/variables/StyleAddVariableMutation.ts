const StyleAddVariableMutation = /* GraphQL */ `
  mutation StyleAddVariableMutation(
    $environment: String!
    $branch: String
    $category: String!
    $name: String!
    $value: Json!
  ) {
    StyleAddVariable(environment: $environment, branch: $branch, category: $category, name: $name, value: $value) {
      category
      name
      value
    }
  }
`;

export default StyleAddVariableMutation;
