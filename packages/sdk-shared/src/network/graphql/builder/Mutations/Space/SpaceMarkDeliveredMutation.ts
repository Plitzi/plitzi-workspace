import type { TSpaceDelivery } from '../../Queries/Space/SpaceDeliveriesQuery';

export type TSpaceMarkDeliveredMutation = TSpaceDelivery;

/** A snapshot marked delivered, with its notes. */
const SpaceMarkDeliveredMutation = /* GraphQL */ `
  mutation SpaceMarkDeliveredMutation($environment: String!, $revision: Int!, $notes: String!) {
    SpaceMarkDelivered(environment: $environment, revision: $revision, notes: $notes) {
      id
      environment
      revision
      notes
      by {
        userId
        name
      }
      at
    }
  }
`;

export default SpaceMarkDeliveredMutation;
