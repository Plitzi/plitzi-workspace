import type { ReviewLinkRevoked } from '../../../../../comments/review';

export type TSpaceReviewLinkRevokeMutation = ReviewLinkRevoked;

/**
 * A review link revoked: its address opens the draft without comments from then on. Its threads are kept for the team,
 * or deleted with it (`deleteThreads`).
 */
const SpaceReviewLinkRevokeMutation = /* GraphQL */ `
  mutation SpaceReviewLinkRevokeMutation($id: String!, $deleteThreads: Boolean) {
    SpaceReviewLinkRevoke(id: $id, deleteThreads: $deleteThreads) {
      revoked
      threadsDeleted
      threadsKept
    }
  }
`;

export default SpaceReviewLinkRevokeMutation;
