const StyleUpdateSelectorVariableMutation = /* GraphQL */ `
  mutation StyleUpdateSelectorVariableMutation(
    $environment: String!
    $branch: String
    $displayMode: String!
    $selector: String!
    $category: String!
    $name: String!
    $value: Json!
  ) {
    StyleUpdateSelectorVariable(
      environment: $environment
      branch: $branch
      displayMode: $displayMode
      selector: $selector
      category: $category
      name: $name
      value: $value
    ) {
      displayMode
      selector
      category
      name
      value
    }
  }
`;

export default StyleUpdateSelectorVariableMutation;
