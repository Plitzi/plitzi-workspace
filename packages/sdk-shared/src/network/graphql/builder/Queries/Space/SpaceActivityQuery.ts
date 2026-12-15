import type {
  AccessActivity,
  ActionActivity,
  BranchActivity,
  CommentActivity,
  PublishActivity,
  ReviewActivity,
  SketchActivity
} from '../../../../../activity';
import type { SpaceChange } from '../../../../../history';

/**
 * A published revision on the timeline. `upToSeq` is the last change recorded before it was published — what it
 * includes — or null when none is recorded. Indicative: derived from the dates.
 */
export type TSnapshotMarker = {
  revision: number;
  environment: string;
  description: string;
  publishedAt: number;
  upToSeq: number | null;
};

/** A change as the activity's timeline carries it: whole, every entity before and after, to be opened in place. */
export type TActivityChange = Omit<SpaceChange, 'spaceId' | 'environment'> & { kind: 'change' };

/**
 * One line of the space's activity, as the builder reads it: a change whole, a publish, an action that failed, an access
 * given or taken.
 */
export type TSpaceActivityItem =
  | TActivityChange
  | PublishActivity
  | ActionActivity
  | AccessActivity
  | CommentActivity
  | BranchActivity
  | ReviewActivity
  | SketchActivity;

/** A page of the space's activity, newest first. `nextBefore` pages further back; null at the end. */
export type TSpaceActivity = {
  items: TSpaceActivityItem[];
  snapshots: TSnapshotMarker[];
  nextBefore: string | null;
};

export type TSpaceActivityQuery = { SpaceActivity: TSpaceActivity };

const SpaceActivityQuery = /* GraphQL */ `
  query SpaceActivityQuery(
    $before: String
    $limit: Int
    $kinds: [String!]
    $userId: Int
    $origin: String
    $entityId: String
    $since: Float
  ) {
    SpaceActivity(
      before: $before
      limit: $limit
      kinds: $kinds
      userId: $userId
      origin: $origin
      entityId: $entityId
      since: $since
    ) {
      items {
        __typename
        ... on SpaceActivityChange {
          kind
          at
          seq
          document
          author {
            userId
            name
          }
          origin
          client
          reason
          threadId
          step
          batch
          summary
          entries
          truncated
          inherits {
            branch
            more
            changes {
              seq
              at
              author {
                userId
                name
              }
              origin
              client
              reason
              summary
            }
          }
        }
        ... on SpaceActivityPublish {
          kind
          at
          author {
            userId
            name
          }
          what
          environment
          message
          reason
        }
        ... on SpaceActivityAction {
          kind
          at
          actionId
          trigger
          status
          environment
          runId
          error
          reason
        }
        ... on SpaceActivityComment {
          kind
          at
          author {
            userId
            name
          }
          client
          event
          threadId
          elementId
          status
          excerpt
          mentions {
            userId
            name
          }
          assignee {
            userId
            name
          }
          visibility
          guest
          message
        }
        ... on SpaceActivityAccess {
          kind
          at
          author {
            userId
            name
          }
          action
          target
          role
          message
        }
        ... on SpaceActivityBranch {
          kind
          at
          author {
            userId
            name
          }
          event
          branch
          message
        }
        ... on SpaceActivityReview {
          kind
          at
          author {
            userId
            name
          }
          event
          reviewId
          environment
          revision
          message
        }
        ... on SpaceActivitySketch {
          kind
          at
          author {
            userId
            name
          }
          client
          event
          sketchId
          pageId
          title
          spacePageId
          message
        }
      }
      snapshots {
        revision
        environment
        description
        publishedAt
        upToSeq
      }
      nextBefore
    }
  }
`;

export default SpaceActivityQuery;
