export type TSpaceCommentDeleteThreadMutation = boolean;

/** A whole thread deleted, by who may moderate the space's comments. */
const SpaceCommentDeleteThreadMutation = /* GraphQL */ `
  mutation SpaceCommentDeleteThreadMutation($environment: String!, $threadId: String!) {
    SpaceCommentDeleteThread(environment: $environment, threadId: $threadId)
  }
`;

export default SpaceCommentDeleteThreadMutation;
