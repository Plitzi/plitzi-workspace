import type { SpaceScheduledPublish } from '../../../../../types';

export type TSpaceSchedulePublishMutation = Pick<SpaceScheduledPublish, 'id' | 'at' | 'status'>;

/**
 * A publish set for later: at `at` (UTC seconds), with its deploy when it needs one. `despiteTests`: why it
 * goes out with its tests not passing.
 */
const SpaceSchedulePublishMutation = /* GraphQL */ `
  mutation SpaceSchedulePublishMutation(
    $domain: String!
    $environment: String!
    $revision: Int!
    $at: Int!
    $despiteTests: String
  ) {
    SpaceSchedulePublish(
      domain: $domain
      environment: $environment
      revision: $revision
      at: $at
      despiteTests: $despiteTests
    )
  }
`;

export default SpaceSchedulePublishMutation;
