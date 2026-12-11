import type { ReviewPolicy } from '../../../../../reviews/types';

export type TSpaceReviewSetPolicyMutation = { policy: ReviewPolicy; pinned: string[] };

/**
 * What publishing to an environment takes, set by who manages the space; `pinned` names the domains that followed its
 * latest snapshot and now keep the one they served.
 */
const SpaceReviewSetPolicyMutation = /* GraphQL */ `
  mutation SpaceReviewSetPolicyMutation($environment: String!, $approvals: Int!, $client: Boolean!) {
    SpaceReviewSetPolicy(environment: $environment, approvals: $approvals, client: $client) {
      policy {
        environment
        approvals
        client
      }
      pinned
    }
  }
`;

export default SpaceReviewSetPolicyMutation;
