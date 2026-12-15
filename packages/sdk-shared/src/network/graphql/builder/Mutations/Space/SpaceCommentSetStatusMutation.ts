import { COMMENT_THREAD_FIELDS } from '../../Queries/Space/commentThreadFields';

import type { CommentThread } from '../../../../../comments/types';

export type TSpaceCommentSetStatusMutation = CommentThread;

const SpaceCommentSetStatusMutation = /* GraphQL */ `
  mutation SpaceCommentSetStatusMutation($environment: String!, $branch: String, $threadId: String!, $status: String!) {
    SpaceCommentSetStatus(environment: $environment branch: $branch, threadId: $threadId, status: $status) {
      ${COMMENT_THREAD_FIELDS}
    }
  }
`;

export default SpaceCommentSetStatusMutation;
