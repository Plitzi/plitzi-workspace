/** A version marked delivered, with its notes. */
export type TSpaceDelivery = {
  id: string;
  environment: string;
  revision: number;
  notes: string;
  by: { userId: number | null; name: string };
  at: number;
};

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
