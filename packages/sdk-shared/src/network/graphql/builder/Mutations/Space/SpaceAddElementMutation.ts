const SpaceAddElementMutation = /* GraphQL */ `
  mutation SpaceAddElementMutation(
    $environment: String!
    $branch: String
    $element: Json!
    $to: String!
    $dropPosition: String!
    $initialItems: [Json]!
    $variables: [SpaceVariableInput]
  ) {
    SpaceAddElement(
      environment: $environment
      branch: $branch
      element: $element
      to: $to
      dropPosition: $dropPosition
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

export default SpaceAddElementMutation;
