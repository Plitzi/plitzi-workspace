import { COMMENT_THREAD_FIELDS } from '../../Queries/Space/commentThreadFields';

import type { CommentThread } from '../../../../../comments/types';

export type TSpaceCommentApproveMutation = CommentThread;

/** What a guest wrote in a thread, approved for an agent to act on. */
const SpaceCommentApproveMutation = /* GraphQL */ `
  mutation SpaceCommentApproveMutation($environment: String!, $branch: String, $threadId: String!) {
    SpaceCommentApprove(environment: $environment branch: $branch, threadId: $threadId) {
      ${COMMENT_THREAD_FIELDS}
    }
  }
`;

export default SpaceCommentApproveMutation;
