const SpaceUpdateSchemaMutation = /* GraphQL */ `
  mutation SpaceUpdateSchemaMutation($environment: String!, $schema: Json!, $step: String) {
    SpaceUpdateSchema(environment: $environment, schema: $schema, step: $step) {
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
  }
`;

export default SpaceUpdateSchemaMutation;
