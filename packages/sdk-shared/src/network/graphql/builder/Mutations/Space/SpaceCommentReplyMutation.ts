import { COMMENT_THREAD_FIELDS } from '../../Queries/Space/commentThreadFields';

import type { CommentThread } from '../../../../../comments/types';

export type TSpaceCommentReplyMutation = CommentThread;

const SpaceCommentReplyMutation = /* GraphQL */ `
  mutation SpaceCommentReplyMutation($environment: String!, $threadId: String!, $body: String!) {
    SpaceCommentReply(environment: $environment, threadId: $threadId, body: $body) {
      ${COMMENT_THREAD_FIELDS}
    }
  }
`;

export default SpaceCommentReplyMutation;
