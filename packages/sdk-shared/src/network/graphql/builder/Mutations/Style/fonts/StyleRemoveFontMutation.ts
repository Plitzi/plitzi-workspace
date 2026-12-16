const StyleRemoveFontMutation = /* GraphQL */ `
  mutation StyleRemoveFontMutation($environment: String!, $branch: String, $family: String!) {
    StyleRemoveFont(environment: $environment, branch: $branch, family: $family) {
      family
    }
  }
`;

export default StyleRemoveFontMutation;
