import type { SpaceDelivery } from '../../../../../handover/types';

/** A version marked delivered, with its notes. */
export type TSpaceDelivery = SpaceDelivery;

export type TSpaceDeliveriesQuery = { SpaceDeliveries: TSpaceDelivery[] };

/** The versions marked delivered, the latest first, with their notes. */
const SpaceDeliveriesQuery = /* GraphQL */ `
  query SpaceDeliveriesQuery {
    SpaceDeliveries {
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

export default SpaceDeliveriesQuery;
