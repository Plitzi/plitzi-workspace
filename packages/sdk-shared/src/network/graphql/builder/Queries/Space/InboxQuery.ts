import type { InboxItem } from '../../../../../notifications/types';

export type TInboxQuery = { Inbox: { items: InboxItem[]; unread: number } };

/** The reader's inbox, across every space: the latest first, and how many are unread. */
const InboxQuery = /* GraphQL */ `
  query InboxQuery($limit: Int) {
    Inbox(limit: $limit) {
      items {
        id
        spaceId
        spaceName
        kind
        title
        excerpt
        link {
          panel
          threadId
          reviewId
          elementId
        }
        at
        read
      }
      unread
    }
  }
`;

export default InboxQuery;
