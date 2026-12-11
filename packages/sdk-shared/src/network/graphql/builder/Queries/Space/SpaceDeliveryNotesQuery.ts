export type TSpaceDeliveryNotesQuery = { SpaceDeliveryNotes: string };

/** The notes a delivery of a snapshot starts from, in plain words, for a person to edit. */
const SpaceDeliveryNotesQuery = /* GraphQL */ `
  query SpaceDeliveryNotesQuery($environment: String!, $revision: Int!) {
    SpaceDeliveryNotes(environment: $environment, revision: $revision)
  }
`;

export default SpaceDeliveryNotesQuery;
