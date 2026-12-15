import { COMMENT_THREAD_FIELDS } from './commentThreadFields';

import type { CommentPerson, CommentSettings, CommentThread } from '../../../../../comments/types';

/**
 * The space's threads, who reads them — what tells their own messages apart, the ones they may change — and the people
 * a message may mention or a thread be assigned to: everyone who reaches the space.
 */
/** What a space's plans give of one of the team's tools: read always, written when included. */
export type TCollaborationTool = { included: boolean; requires: string | null; upgradeUrl: string | null };

export type TSpaceComments = {
  viewerId: number | null;
  threads: CommentThread[];
  people: CommentPerson[];
  settings: CommentSettings;
  plan: { comments: TCollaborationTool; reviewLinks: TCollaborationTool };
};

export type TSpaceCommentsQuery = { SpaceComments: TSpaceComments };

const SpaceCommentsQuery = /* GraphQL */ `
  query SpaceCommentsQuery(
    $environment: String!
    $branch: String
    $statuses: [String!]
    $elementId: String
    $pageId: String
    $forMe: Boolean
  ) {
    SpaceComments(
      environment: $environment
      branch: $branch
      statuses: $statuses
      elementId: $elementId
      pageId: $pageId
      forMe: $forMe
    ) {
      viewerId
      threads {
        ${COMMENT_THREAD_FIELDS}
      }
      people {
        userId
        name
      }
      settings {
        deleteAfterDays
      }
      plan {
        comments {
          included
          requires
          upgradeUrl
        }
        reviewLinks {
          included
          requires
          upgradeUrl
        }
      }
    }
  }
`;

export default SpaceCommentsQuery;
