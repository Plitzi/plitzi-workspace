const StyleRemoveSelectorMutation = /* GraphQL */ `
  mutation StyleRemoveSelectorMutation(
    $environment: String!
    $branch: String
    $displayMode: String
    $selector: String!
  ) {
    StyleRemoveSelector(environment: $environment, branch: $branch, displayMode: $displayMode, selector: $selector) {
      displayMode
      selector
    }
  }
`;

export default StyleRemoveSelectorMutation;
