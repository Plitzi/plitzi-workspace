/** A comment thread's fields, as every query and mutation of the builder's comments asks for them: one list. */
export const COMMENT_THREAD_FIELDS = /* GraphQL */ `
  id
  elementId
  pageId
  sketchId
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
    mentions {
      userId
      name
    }
    guest
    internal
  }
  createdAt
  updatedAt
  statusBy {
    userId
    name
  }
  statusAt
  statusClient
  assignee {
    userId
    name
  }
  assignedBy {
    userId
    name
  }
  assignedAt
  visibility
  linkId
  approval
  approvedBy {
    userId
    name
  }
  approvedAt
  changesSince
  changesMade
`;
