import type { SpaceWebhook } from '../../../../../notifications/types';

export type TSpaceWebhookUpdateMutation = SpaceWebhook;

/** A webhook's address, events or switch changed. */
const SpaceWebhookUpdateMutation = /* GraphQL */ `
  mutation SpaceWebhookUpdateMutation($id: String!, $url: String, $events: [String!], $enabled: Boolean) {
    SpaceWebhookUpdate(id: $id, url: $url, events: $events, enabled: $enabled) {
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
  }
`;

export default SpaceWebhookUpdateMutation;
