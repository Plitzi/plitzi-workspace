import type { TestsStandingAnswer } from '../../../../../spaceTests/types';

export type TSpaceTestsStandingMutation = TestsStandingAnswer;

/**
 * How the space's tests stand against one content of it, its journeys played there when they were not yet: a version
 * (`environment` and `revision`), an open branch joined with the draft (`branch`), or the draft as it is saved.
 * `into`: the environment the draft would be saved to, for the domains that would show it at once. `again` plays them
 * once more.
 */
const SpaceTestsStandingMutation = /* GraphQL */ `
  mutation SpaceTestsStandingMutation(
    $environment: String
    $revision: Int
    $branch: String
    $into: String
    $again: Boolean
  ) {
    SpaceTestsStanding(environment: $environment, revision: $revision, branch: $branch, into: $into, again: $again)
  }
`;

export default SpaceTestsStandingMutation;
