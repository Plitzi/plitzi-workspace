const StyleRemoveSelectorsMutation = /* GraphQL */ `
  mutation StyleRemoveSelectorsMutation(
    $environment: String!
    $branch: String
    $displayMode: String
    $selectors: [String!]!
  ) {
    StyleRemoveSelectors(environment: $environment, branch: $branch, displayMode: $displayMode, selectors: $selectors) {
      displayMode
      selectors
    }
  }
`;

export default StyleRemoveSelectorsMutation;
