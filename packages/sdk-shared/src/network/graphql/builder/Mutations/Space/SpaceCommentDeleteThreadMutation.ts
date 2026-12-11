export type TSpaceCommentDeleteThreadMutation = boolean;

/** A whole thread deleted, by whoever opened it or someone who may edit the space. */
const SpaceCommentDeleteThreadMutation = /* GraphQL */ `
  mutation SpaceCommentDeleteThreadMutation($environment: String!, $threadId: String!) {
    SpaceCommentDeleteThread(environment: $environment, threadId: $threadId)
  }
`;

export default SpaceCommentDeleteThreadMutation;
