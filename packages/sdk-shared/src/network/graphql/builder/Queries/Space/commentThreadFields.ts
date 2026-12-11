/** A comment thread's fields, as every query and mutation of the builder's comments asks for them: one list. */
export const COMMENT_THREAD_FIELDS = /* GraphQL */ `
  id
  elementId
  pageId
  context {
    breakpoint
    state
    theme
  }
  status
  messages {
    id
    author {
      userId
      name
    }
    client
    at
    body
    editedAt
  }
  createdAt
  updatedAt
  statusBy {
    userId
    name
  }
  statusAt
`;
