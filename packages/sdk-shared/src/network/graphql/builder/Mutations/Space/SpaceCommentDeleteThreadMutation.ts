export type TSpaceCommentDeleteThreadMutation = boolean;

/** A whole thread deleted, by who may moderate the space's comments. */
const SpaceCommentDeleteThreadMutation = /* GraphQL */ `
  mutation SpaceCommentDeleteThreadMutation($environment: String!, $branch: String, $threadId: String!) {
    SpaceCommentDeleteThread(environment: $environment, branch: $branch, threadId: $threadId)
  }
`;

export default SpaceCommentDeleteThreadMutation;
