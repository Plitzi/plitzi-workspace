import { COMMENT_THREAD_FIELDS } from './commentThreadFields';

import type { CommentPerson, CommentThread } from '../../../../../comments/types';

/**
 * The space's threads, who reads them — what tells their own messages apart, the ones they may change — and the people
 * a message may mention or a thread be assigned to: everyone who reaches the space.
 */
export type TSpaceComments = { viewerId: number | null; threads: CommentThread[]; people: CommentPerson[] };

export type TSpaceCommentsQuery = { SpaceComments: TSpaceComments };

const SpaceCommentsQuery = /* GraphQL */ `
  query SpaceCommentsQuery(
    $environment: String!
    $statuses: [String!]
    $elementId: String
    $pageId: String
    $forMe: Boolean
  ) {
    SpaceComments(
      environment: $environment
      statuses: $statuses
      elementId: $elementId
      pageId: $pageId
      forMe: $forMe
    ) {
      viewerId
      threads {
        ${COMMENT_THREAD_FIELDS}
      }
      people {
        userId
        name
      }
    }
  }
`;

export default SpaceCommentsQuery;
