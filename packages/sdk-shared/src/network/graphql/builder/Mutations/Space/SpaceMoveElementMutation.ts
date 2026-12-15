const SpaceMoveElementMutation = /* GraphQL */ `
  mutation SpaceMoveElementMutation(
    $environment: String!
    $branch: String
    $elementId: String!
    $from: String!
    $to: String!
    $dropPosition: String!
  ) {
    SpaceMoveElement(
      environment: $environment
      branch: $branch
      elementId: $elementId
      from: $from
      to: $to
      dropPosition: $dropPosition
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

export default SpaceMoveElementMutation;
