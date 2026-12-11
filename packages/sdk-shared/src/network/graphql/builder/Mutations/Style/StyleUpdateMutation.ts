const StyleUpdateMutation = /* GraphQL */ `
  mutation StyleUpdateMutation($environment: String!, $style: Json!, $step: String) {
    StyleUpdate(environment: $environment, style: $style, step: $step) {
      id
      variables
      platform
      mode
      cache
    }
  }
`;

export default StyleUpdateMutation;
