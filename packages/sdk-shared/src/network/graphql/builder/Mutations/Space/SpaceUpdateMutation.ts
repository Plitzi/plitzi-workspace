const SpaceUpdateMutation = /* GraphQL */ `
  mutation SpaceUpdateMutation($environment: String!, $schema: Json!, $style: Json!) {
    SpaceUpdateSchema(environment: $environment, schema: $schema) {
      schema {
        settings
        flat {
          id
          definition {
            label
            type
            initialState
            styleSelectors
            bindings
            interactions
            parentId
            rootId
            items
          }
          attributes
        }
        pages
      }
    }
    StyleUpdate(environment: $environment, style: $style) {
      id
      platform
      cache
    }
  }
`;

export default SpaceUpdateMutation;
