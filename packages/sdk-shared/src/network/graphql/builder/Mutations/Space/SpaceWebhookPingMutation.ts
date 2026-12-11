export type TSpaceWebhookPingMutation = number;

/** A test sent to a webhook. */
const SpaceWebhookPingMutation = /* GraphQL */ `
  mutation SpaceWebhookPingMutation($id: String!) {
    SpaceWebhookPing(id: $id)
  }
`;

export default SpaceWebhookPingMutation;
