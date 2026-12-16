const StyleAddFontMutation = /* GraphQL */ `
  mutation StyleAddFontMutation($environment: String!, $branch: String, $font: Json!) {
    StyleAddFont(environment: $environment, branch: $branch, font: $font) {
      family
    }
  }
`;

export default StyleAddFontMutation;
