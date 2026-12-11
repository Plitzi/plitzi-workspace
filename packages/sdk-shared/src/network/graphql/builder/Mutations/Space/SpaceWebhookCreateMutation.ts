import type { SpaceWebhook } from '../../../../../notifications/types';

export type TSpaceWebhookCreateMutation = { webhook: SpaceWebhook; secret: string };

/** A webhook made: it, and its secret — shown this once. */
const SpaceWebhookCreateMutation = /* GraphQL */ `
  mutation SpaceWebhookCreateMutation($url: String!, $events: [String!]) {
    SpaceWebhookCreate(url: $url, events: $events) {
      webhook {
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
      secret
    }
  }
`;

export default SpaceWebhookCreateMutation;
