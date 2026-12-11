import { COMMENT_THREAD_FIELDS } from './commentThreadFields';

import type { CommentThread } from '../../../../../comments/types';

/** The space's threads, and who reads them — what tells their own messages apart, the ones they may change. */
export type TSpaceComments = { viewerId: number | null; threads: CommentThread[] };

export type TSpaceCommentsQuery = { SpaceComments: TSpaceComments };

const SpaceCommentsQuery = /* GraphQL */ `
  query SpaceCommentsQuery($environment: String!, $statuses: [String!], $elementId: String, $pageId: String) {
    SpaceComments(environment: $environment, statuses: $statuses, elementId: $elementId, pageId: $pageId) {
      viewerId
      threads {
        ${COMMENT_THREAD_FIELDS}
      }
    }
  }
`;

export default SpaceCommentsQuery;
