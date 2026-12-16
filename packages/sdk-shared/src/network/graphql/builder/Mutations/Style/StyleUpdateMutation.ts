const StyleUpdateMutation = /* GraphQL */ `
  mutation StyleUpdateMutation($environment: String!, $branch: String, $style: Json!, $step: String) {
    StyleUpdate(environment: $environment, branch: $branch, style: $style, step: $step) {
      id
      variables
      platform
      mode
      cache
    }
  }
`;

export default StyleUpdateMutation;
