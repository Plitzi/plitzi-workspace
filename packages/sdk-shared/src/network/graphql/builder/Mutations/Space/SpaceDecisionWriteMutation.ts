import type { TSpaceDecision } from '../../Queries/Space/SpaceDecisionsQuery';

export type TSpaceDecisionWriteMutation = TSpaceDecision;

/** A decision written: a new one, or `id`'s changed whole. */
const SpaceDecisionWriteMutation = /* GraphQL */ `
  mutation SpaceDecisionWriteMutation(
    $id: String
    $title: String!
    $body: String!
    $pageId: String
    $elementId: String
  ) {
    SpaceDecisionWrite(id: $id, title: $title, body: $body, pageId: $pageId, elementId: $elementId) {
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

export default SpaceDecisionWriteMutation;
