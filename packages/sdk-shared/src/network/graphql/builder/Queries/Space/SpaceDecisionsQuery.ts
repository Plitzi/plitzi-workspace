import type { DecisionNote } from '../../../../../handover/types';

/** A decision kept with the space: what was decided, why, who wrote it, and what it is about. */
export type TSpaceDecision = DecisionNote;

export type TSpaceDecisionsQuery = { SpaceDecisions: TSpaceDecision[] };

/** The decisions kept with the space, the latest first. */
const SpaceDecisionsQuery = /* GraphQL */ `
  query SpaceDecisionsQuery {
    SpaceDecisions {
      id
      title
      body
      by {
        userId
        name
      }
      client
      at
      updatedAt
      about {
        pageId
        elementId
      }
    }
  }
`;

export default SpaceDecisionsQuery;
