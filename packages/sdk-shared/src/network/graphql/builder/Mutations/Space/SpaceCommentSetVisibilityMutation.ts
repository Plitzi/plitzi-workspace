import { COMMENT_THREAD_FIELDS } from '../../Queries/Space/commentThreadFields';

import type { CommentThread } from '../../../../../comments/types';

export type TSpaceCommentSetVisibilityMutation = CommentThread;

/** A thread kept for the team, or shared with the client on review links. */
const SpaceCommentSetVisibilityMutation = /* GraphQL */ `
  mutation SpaceCommentSetVisibilityMutation($environment: String!, $threadId: String!, $visibility: String!) {
    SpaceCommentSetVisibility(environment: $environment, threadId: $threadId, visibility: $visibility) {
      ${COMMENT_THREAD_FIELDS}
    }
  }
`;

export default SpaceCommentSetVisibilityMutation;
