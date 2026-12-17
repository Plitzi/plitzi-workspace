import type { PluginRaw, SchemaRaw, Style } from '../../../../types';

export type TInitQuery = {
  Space?: {
    definition: SchemaRaw['definition'];
    plugins: PluginRaw[];
    schema: SchemaRaw;
    style: Style;
  };
};

const InitQuery = /* GraphQL */ `
  query InitQuery($environment: String!, $branch: String, $revision: Int) {
    Space(environment: $environment, branch: $branch, revision: $revision) {
      definition {
        name
        permanentUrl
      }
      schema {
        settings
        rsc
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
            runtime
            defer
            loadStrategy
            flag {
              name
              is
            }
            anchor
            motion {
              enter
              on
              duration
              delay
              stagger
              loop
            }
            quiet
          }
          attributes
        }
        pages
        components
        flags
        pageFolders {
          id
          name
          slug
          parentId
          tenant
        }
        variables {
          name
          category
          type
          value
          subValues {
            when
            value
          }
        }
      }
      plugins {
        type
        resource
        settings
      }
      style {
        id
        platform
        variables
        mode
        fonts
        keyframes
        cache
      }
    }
  }
`;

export default InitQuery;
