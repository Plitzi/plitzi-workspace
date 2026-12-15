import { COMMENT_THREAD_FIELDS } from '../../Queries/Space/commentThreadFields';

import type { CommentThread } from '../../../../../comments/types';

/** The thread as it is left — none when its last message went, and the thread with it. */
export type TSpaceCommentDeleteMessageMutation = { thread: CommentThread | null };

const SpaceCommentDeleteMessageMutation = /* GraphQL */ `
  mutation SpaceCommentDeleteMessageMutation($environment: String!, $branch: String, $threadId: String!, $messageId: String!) {
    SpaceCommentDeleteMessage(environment: $environment branch: $branch, threadId: $threadId, messageId: $messageId) {
      thread {
        ${COMMENT_THREAD_FIELDS}
      }
    }
  }
`;

export default SpaceCommentDeleteMessageMutation;
