export type TSpaceWebhookRemoveMutation = boolean;

/** A webhook removed, with its deliveries. */
const SpaceWebhookRemoveMutation = /* GraphQL */ `
  mutation SpaceWebhookRemoveMutation($id: String!) {
    SpaceWebhookRemove(id: $id)
  }
`;

export default SpaceWebhookRemoveMutation;
