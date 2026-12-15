const SpaceAddSnippetMutation = /* GraphQL */ `
  mutation SpaceAddSnippetMutation(
    $environment: String!
    $branch: String
    $element: Json!
    $style: Json
    $dropPosition: String!
    $to: String!
    $initialItems: [Json]!
    $variables: [SpaceVariableInput]
  ) {
    SpaceAddSnippet(
      environment: $environment
      branch: $branch
      element: $element
      style: $style
      dropPosition: $dropPosition
      to: $to
      initialItems: $initialItems
      variables: $variables
    ) {
      id
      definition {
        label
        type
        initialState
        styleSelectors
        bindings
        interactions
        parentId
        rootId
        items
      }
      attributes
    }
  }
`;

export default SpaceAddSnippetMutation;
