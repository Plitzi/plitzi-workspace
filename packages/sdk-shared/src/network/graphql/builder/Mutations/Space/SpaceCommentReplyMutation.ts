import { COMMENT_THREAD_FIELDS } from '../../Queries/Space/commentThreadFields';

import type { CommentThread } from '../../../../../comments/types';

export type TSpaceCommentReplyMutation = CommentThread;

/** A reply at the end of a thread — on one shared with a client, an internal note of the team when `internal`. */
const SpaceCommentReplyMutation = /* GraphQL */ `
  mutation SpaceCommentReplyMutation($environment: String!, $branch: String, $threadId: String!, $body: String!, $internal: Boolean) {
    SpaceCommentReply(environment: $environment branch: $branch, threadId: $threadId, body: $body, internal: $internal) {
      ${COMMENT_THREAD_FIELDS}
    }
  }
`;

export default SpaceCommentReplyMutation;
