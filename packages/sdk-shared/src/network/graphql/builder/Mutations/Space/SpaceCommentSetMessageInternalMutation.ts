import { COMMENT_THREAD_FIELDS } from '../../Queries/Space/commentThreadFields';

import type { CommentThread } from '../../../../../comments/types';

export type TSpaceCommentSetMessageInternalMutation = CommentThread;

/** A message of the team made an internal note — read by the team alone — or one the client reads on the review link. */
const SpaceCommentSetMessageInternalMutation = /* GraphQL */ `
  mutation SpaceCommentSetMessageInternalMutation(
    $environment: String!
    $branch: String
    $threadId: String!
    $messageId: String!
    $internal: Boolean!
  ) {
    SpaceCommentSetMessageInternal(
      environment: $environment
      branch: $branch
      threadId: $threadId
      messageId: $messageId
      internal: $internal
    ) {
      ${COMMENT_THREAD_FIELDS}
    }
  }
`;

export default SpaceCommentSetMessageInternalMutation;
