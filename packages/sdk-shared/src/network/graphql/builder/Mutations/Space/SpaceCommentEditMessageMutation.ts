import { COMMENT_THREAD_FIELDS } from '../../Queries/Space/commentThreadFields';

import type { CommentThread } from '../../../../../comments/types';

export type TSpaceCommentEditMessageMutation = CommentThread;

const SpaceCommentEditMessageMutation = /* GraphQL */ `
  mutation SpaceCommentEditMessageMutation(
    $environment: String!
    $threadId: String!
    $messageId: String!
    $body: String!
  ) {
    SpaceCommentEditMessage(environment: $environment, threadId: $threadId, messageId: $messageId, body: $body) {
      ${COMMENT_THREAD_FIELDS}
    }
  }
`;

export default SpaceCommentEditMessageMutation;
