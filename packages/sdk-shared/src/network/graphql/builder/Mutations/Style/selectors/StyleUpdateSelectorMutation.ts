const StyleUpdateSelectorMutation = /* GraphQL */ `
  mutation StyleUpdateSelectorMutation(
    $environment: String!
    $branch: String
    $displayMode: String!
    $selector: String!
    $path: String
    $style: Json
    $params: Json!
  ) {
    StyleUpdateSelector(
      environment: $environment
      branch: $branch
      displayMode: $displayMode
      selector: $selector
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

export default StyleUpdateSelectorMutation;
