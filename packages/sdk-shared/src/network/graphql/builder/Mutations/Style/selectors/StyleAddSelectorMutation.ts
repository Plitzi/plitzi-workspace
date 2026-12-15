const StyleAddSelectorMutation = /* GraphQL */ `
  mutation StyleAddSelectorMutation(
    $environment: String!
    $branch: String
    $displayMode: String!
    $selector: String!
    $type: String!
    $path: String
    $style: Json
    $params: Json!
  ) {
    StyleAddSelector(
      environment: $environment
      branch: $branch
      displayMode: $displayMode
      selector: $selector
      type: $type
      path: $path
      style: $style
      params: $params
    ) {
      displayMode
      selector
      type
      path
      style
      params
    }
  }
`;

export default StyleAddSelectorMutation;
