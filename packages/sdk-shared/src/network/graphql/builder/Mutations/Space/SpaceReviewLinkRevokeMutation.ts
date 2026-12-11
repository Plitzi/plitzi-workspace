export type TSpaceReviewLinkRevokeMutation = boolean;

/** A review link revoked: its address opens the draft without comments from then on. */
const SpaceReviewLinkRevokeMutation = /* GraphQL */ `
  mutation SpaceReviewLinkRevokeMutation($id: String!) {
    SpaceReviewLinkRevoke(id: $id)
  }
`;

export default SpaceReviewLinkRevokeMutation;
