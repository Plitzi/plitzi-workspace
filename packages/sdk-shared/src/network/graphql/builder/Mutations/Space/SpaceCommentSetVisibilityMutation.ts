import { COMMENT_THREAD_FIELDS } from '../../Queries/Space/commentThreadFields';

import type { CommentThread } from '../../../../../comments/types';

export type TSpaceCommentSetVisibilityMutation = CommentThread;

/** A thread kept for the team, or shared with the client of one review link (`linkId`). */
const SpaceCommentSetVisibilityMutation = /* GraphQL */ `
  mutation SpaceCommentSetVisibilityMutation(
    $environment: String!
    $threadId: String!
    $visibility: String!
    $linkId: String
  ) {
    SpaceCommentSetVisibility(environment: $environment, threadId: $threadId, visibility: $visibility, linkId: $linkId) {
      ${COMMENT_THREAD_FIELDS}
    }
  }
`;

export default SpaceCommentSetVisibilityMutation;
