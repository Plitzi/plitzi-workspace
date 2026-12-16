const StyleUpdateVariableMutation = /* GraphQL */ `
  mutation StyleUpdateVariableMutation(
    $environment: String!
    $branch: String
    $category: String!
    $name: String!
    $value: Json!
  ) {
    StyleUpdateVariable(environment: $environment, branch: $branch, category: $category, name: $name, value: $value) {
      category
      name
      value
    }
  }
`;

export default StyleUpdateVariableMutation;
