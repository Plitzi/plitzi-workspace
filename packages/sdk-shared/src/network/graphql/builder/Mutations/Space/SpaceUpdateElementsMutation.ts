const SpaceUpdateElementsMutation = /* GraphQL */ `
  mutation SpaceUpdateElementsMutation($environment: String!, $branch: String, $elements: [Json!]!, $before: [Json!]!) {
    SpaceUpdateElements(environment: $environment, branch: $branch, elements: $elements, before: $before) {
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

export default SpaceUpdateElementsMutation;
