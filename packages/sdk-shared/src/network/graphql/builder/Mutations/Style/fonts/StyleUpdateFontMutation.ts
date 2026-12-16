const StyleUpdateFontMutation = /* GraphQL */ `
  mutation StyleUpdateFontMutation($environment: String!, $branch: String, $family: String!, $font: Json!) {
    StyleUpdateFont(environment: $environment, branch: $branch, family: $family, font: $font) {
      family
    }
  }
`;

export default StyleUpdateFontMutation;
