const StyleSetKeyframesMutation = /* GraphQL */ `
  mutation StyleSetKeyframesMutation($environment: String!, $branch: String, $name: String!, $frames: Json!) {
    StyleSetKeyframes(environment: $environment, branch: $branch, name: $name, frames: $frames) {
      name
    }
  }
`;

export default StyleSetKeyframesMutation;
