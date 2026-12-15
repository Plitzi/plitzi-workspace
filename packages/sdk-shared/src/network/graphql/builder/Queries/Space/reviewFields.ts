/** What the builder reads of a version review: the same fields wherever a review is answered. */
export const REVIEW_FIELDS = /* GraphQL */ `
  id
  environment
  branch
  revision
  description
  note
  requestedBy { userId name }
  requestedAt
  reviewers { userId name }
  verdicts { by { userId name guest } verdict at note }
  status
  waitingFor
`;
