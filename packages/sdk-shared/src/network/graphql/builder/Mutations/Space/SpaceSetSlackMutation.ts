import type { SpaceSlack } from '../../../../../notifications/types';

export type TSpaceSetSlackMutation = SpaceSlack | null;

/** The space's Slack channel set, or removed. */
const SpaceSetSlackMutation = /* GraphQL */ `
  mutation SpaceSetSlackMutation($url: String, $events: [String!]) {
    SpaceSetSlack(url: $url, events: $events) {
      url
      events
    }
  }
`;

export default SpaceSetSlackMutation;
