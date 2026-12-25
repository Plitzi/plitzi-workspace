import type { InboxItem } from '../../../../../notifications/types';

export type TInboxQuery = { Inbox: { items: InboxItem[]; unread: number; more: boolean } };

/** The reader's inbox, across every space: the latest first, a page at a time (`after`), and how many are unread. */
const InboxQuery = /* GraphQL */ `
  query InboxQuery($limit: Int, $after: String) {
    Inbox(limit: $limit, after: $after) {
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
          branch
        }
        at
        read
      }
      unread
      more
    }
  }
`;

export default InboxQuery;
