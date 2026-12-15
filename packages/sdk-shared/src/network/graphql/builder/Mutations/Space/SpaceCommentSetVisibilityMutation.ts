import { COMMENT_THREAD_FIELDS } from '../../Queries/Space/commentThreadFields';

import type { CommentThread } from '../../../../../comments/types';

export type TSpaceCommentSetVisibilityMutation = CommentThread;

/**
 * A thread kept for the team, or shared with the client of one review link (`linkId`) — the team's messages named in
 * `internal` kept as internal notes, the rest the client reads.
 */
const SpaceCommentSetVisibilityMutation = /* GraphQL */ `
  mutation SpaceCommentSetVisibilityMutation(
    $environment: String!
    $branch: String
    $threadId: String!
    $visibility: String!
    $linkId: String
    $internal: [String!]
  ) {
    SpaceCommentSetVisibility(
      environment: $environment
      branch: $branch
      threadId: $threadId
      visibility: $visibility
      linkId: $linkId
      internal: $internal
    ) {
      ${COMMENT_THREAD_FIELDS}
    }
  }
`;

export default SpaceCommentSetVisibilityMutation;
