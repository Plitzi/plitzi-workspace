const SpaceUpdateSchemaMutation = /* GraphQL */ `
  mutation SpaceUpdateSchemaMutation($environment: String!, $branch: String, $schema: Json!, $step: String) {
    SpaceUpdateSchema(environment: $environment, branch: $branch, schema: $schema, step: $step) {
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
