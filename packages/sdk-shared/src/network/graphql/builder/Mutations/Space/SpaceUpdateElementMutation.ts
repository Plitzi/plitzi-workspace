const SpaceUpdateElementMutation = /* GraphQL */ `
  mutation SpaceUpdateElementMutation($environment: String!, $branch: String, $element: Json!) {
    SpaceUpdateElement(environment: $environment, branch: $branch, element: $element) {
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

export default SpaceUpdateElementMutation;
