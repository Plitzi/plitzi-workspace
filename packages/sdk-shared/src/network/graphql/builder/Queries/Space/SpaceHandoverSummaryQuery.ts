export type TSpaceHandoverSummaryQuery = { SpaceHandoverSummary: string };

/** What the next person on the project needs: open comments, waiting reviews, the last two weeks' decisions. */
const SpaceHandoverSummaryQuery = /* GraphQL */ `
  query SpaceHandoverSummaryQuery {
    SpaceHandoverSummary
  }
`;

export default SpaceHandoverSummaryQuery;
