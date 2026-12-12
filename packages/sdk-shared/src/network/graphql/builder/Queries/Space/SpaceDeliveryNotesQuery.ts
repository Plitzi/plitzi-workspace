import type { DeliveryNotes } from '../../../../../handover/types';

export type TSpaceDeliveryNotesQuery = { SpaceDeliveryNotes: DeliveryNotes };

/**
 * The notes a delivery of a snapshot starts from, for a person to edit: the ones written for it (who wrote them, and
 * through what), or the draft read off the version in plain words.
 */
const SpaceDeliveryNotesQuery = /* GraphQL */ `
  query SpaceDeliveryNotesQuery($environment: String!, $revision: Int!) {
    SpaceDeliveryNotes(environment: $environment, revision: $revision) {
      notes
      drafted {
        by
        client
        at
      }
    }
  }
`;

export default SpaceDeliveryNotesQuery;
