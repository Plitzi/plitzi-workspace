const StyleRemoveKeyframesMutation = /* GraphQL */ `
  mutation StyleRemoveKeyframesMutation($environment: String!, $branch: String, $name: String!) {
    StyleRemoveKeyframes(environment: $environment, branch: $branch, name: $name) {
      name
    }
  }
`;

export default StyleRemoveKeyframesMutation;
