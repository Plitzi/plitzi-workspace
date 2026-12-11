import { COMMENT_THREAD_FIELDS } from '../../Queries/Space/commentThreadFields';

import type { CommentThread } from '../../../../../comments/types';

export type TSpaceCommentCreateMutation = CommentThread;

const SpaceCommentCreateMutation = /* GraphQL */ `
  mutation SpaceCommentCreateMutation(
    $environment: String!
    $elementId: String!
    $context: Json!
    $body: String!
  ) {
    SpaceCommentCreate(
      environment: $environment
      elementId: $elementId
      context: $context
      body: $body
    ) {
      ${COMMENT_THREAD_FIELDS}
    }
  }
`;

export default SpaceCommentCreateMutation;
