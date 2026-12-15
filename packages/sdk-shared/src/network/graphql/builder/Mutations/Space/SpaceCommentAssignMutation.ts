import { COMMENT_THREAD_FIELDS } from '../../Queries/Space/commentThreadFields';

import type { CommentThread } from '../../../../../comments/types';

export type TSpaceCommentAssignMutation = CommentThread;

/** A thread given to a person who reaches the space (`userId`), or to nobody (`null`). */
const SpaceCommentAssignMutation = /* GraphQL */ `
  mutation SpaceCommentAssignMutation($environment: String!, $branch: String, $threadId: String!, $userId: Int) {
    SpaceCommentAssign(environment: $environment branch: $branch, threadId: $threadId, userId: $userId) {
      ${COMMENT_THREAD_FIELDS}
    }
  }
`;

export default SpaceCommentAssignMutation;
