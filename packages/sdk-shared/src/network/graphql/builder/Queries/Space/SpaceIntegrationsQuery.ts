import type { SpaceSlack, SpaceWebhook } from '../../../../../notifications/types';

export type TSpaceIntegrationsQuery = { SpaceIntegrations: { webhooks: SpaceWebhook[]; slack: SpaceSlack | null } };

/** The space's webhooks and its Slack channel: what its events are sent to. */
const SpaceIntegrationsQuery = /* GraphQL */ `
  query SpaceIntegrationsQuery {
    SpaceIntegrations {
      webhooks {
        id
        url
        events
        enabled
        createdAt
        lastDelivery {
          at
          ok
          status
          error
        }
      }
      slack {
        url
        events
      }
    }
  }
`;

export default SpaceIntegrationsQuery;
