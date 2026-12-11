export type TSpaceWebhookTurnSecretMutation = string;

/** A webhook's secret turned: the new one, shown this once. */
const SpaceWebhookTurnSecretMutation = /* GraphQL */ `
  mutation SpaceWebhookTurnSecretMutation($id: String!) {
    SpaceWebhookTurnSecret(id: $id)
  }
`;

export default SpaceWebhookTurnSecretMutation;
