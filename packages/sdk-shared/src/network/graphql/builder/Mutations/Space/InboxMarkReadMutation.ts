export type TInboxMarkReadMutation = number;

/** Inbox items read: these, or every unread one. */
const InboxMarkReadMutation = /* GraphQL */ `
  mutation InboxMarkReadMutation($ids: [String!]) {
    InboxMarkRead(ids: $ids)
  }
`;

export default InboxMarkReadMutation;
