import type { WebhookDelivery } from '../../../../../notifications/types';

export type TSpaceWebhookDeliveriesQuery = { SpaceWebhookDeliveries: WebhookDelivery[] };

/** A webhook's latest deliveries and how each went. */
const SpaceWebhookDeliveriesQuery = /* GraphQL */ `
  query SpaceWebhookDeliveriesQuery($webhookId: String!) {
    SpaceWebhookDeliveries(webhookId: $webhookId) {
      id
      event
      status
      attempts
      lastStatus
      lastError
      at
      nextAt
    }
  }
`;

export default SpaceWebhookDeliveriesQuery;
