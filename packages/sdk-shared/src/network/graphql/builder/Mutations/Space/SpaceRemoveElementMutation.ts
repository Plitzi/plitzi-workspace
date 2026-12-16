const SpaceRemoveElementMutation = /* GraphQL */ `
  mutation SpaceRemoveElementMutation($environment: String!, $branch: String, $elementId: String!) {
    SpaceRemoveElement(environment: $environment, branch: $branch, elementId: $elementId) {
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

export default SpaceRemoveElementMutation;
