import type { Follow } from '../../../../../notifications/types';

export type TSpaceFollowMutation = Follow[];

/** The space, a page or an element followed, muted, or left. */
const SpaceFollowMutation = /* GraphQL */ `
  mutation SpaceFollowMutation($kind: String!, $id: String, $mode: String) {
    SpaceFollow(kind: $kind, id: $id, mode: $mode) {
      target {
        kind
        id
      }
      mode
    }
  }
`;

export default SpaceFollowMutation;
