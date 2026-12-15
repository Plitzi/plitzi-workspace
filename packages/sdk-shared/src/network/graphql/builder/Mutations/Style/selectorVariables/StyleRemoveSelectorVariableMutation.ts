const StyleRemoveSelectorVariableMutation = /* GraphQL */ `
  mutation StyleRemoveSelectorVariableMutation(
    $environment: String!
    $branch: String
    $displayMode: String!
    $selector: String!
    $category: String!
    $name: String!
  ) {
    StyleRemoveSelectorVariable(
      environment: $environment
      branch: $branch
      displayMode: $displayMode
      selector: $selector
      category: $category
      name: $name
    ) {
      displayMode
      selector
      category
      name
    }
  }
`;

export default StyleRemoveSelectorVariableMutation;
