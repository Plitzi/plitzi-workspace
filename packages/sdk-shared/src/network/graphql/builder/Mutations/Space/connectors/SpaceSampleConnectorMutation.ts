import type { ConnectorSample } from '../../../../../../types';

/** The payload itself, as every mutation's — see `SpaceAddConnectorMutation`. */
export type TSpaceSampleConnectorMutation = ConnectorSample;

const SpaceSampleConnectorMutation = /* GraphQL */ `
  mutation SpaceSampleConnectorMutation($manifest: Json!, $endpoint: String, $resource: String) {
    SpaceSampleConnector(manifest: $manifest, endpoint: $endpoint, resource: $resource) {
      fields {
        name
        type
        sample
      }
      problem
    }
  }
`;

export default SpaceSampleConnectorMutation;
