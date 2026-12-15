import { COMMENT_THREAD_FIELDS } from '../../Queries/Space/commentThreadFields';

import type { CommentThread } from '../../../../../comments/types';

/** The threads moved: each now a thread of the space, on the element its layer or object became. */
export type TSpaceCommentFollowSketchPageMutation = CommentThread[];

const SpaceCommentFollowSketchPageMutation = /* GraphQL */ `
  mutation SpaceCommentFollowSketchPageMutation(
    $environment: String!
    $branch: String
    $sketchId: String!
    $pageId: String!
    $spacePageId: String!
    $elements: Json!
  ) {
    SpaceCommentFollowSketchPage(
      environment: $environment
      branch: $branch
      sketchId: $sketchId
      pageId: $pageId
      spacePageId: $spacePageId
      elements: $elements
    ) {
      ${COMMENT_THREAD_FIELDS}
    }
  }
`;

export default SpaceCommentFollowSketchPageMutation;
