import { COMMENT_THREAD_FIELDS } from '../../Queries/Space/commentThreadFields';

import type { CommentThread } from '../../../../../comments/types';

export type TSpaceCommentCreateMutation = CommentThread;

const SpaceCommentCreateMutation = /* GraphQL */ `
  mutation SpaceCommentCreateMutation(
    $environment: String!
    $branch: String
    $elementId: String!
    $context: Json!
    $body: String!
    $sketchId: String
    $pageId: String
  ) {
    SpaceCommentCreate(
      environment: $environment
      branch: $branch
      elementId: $elementId
      context: $context
      body: $body
      sketchId: $sketchId
      pageId: $pageId
    ) {
      ${COMMENT_THREAD_FIELDS}
    }
  }
`;

export default SpaceCommentCreateMutation;
