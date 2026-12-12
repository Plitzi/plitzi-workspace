import type { NotificationPrefs } from '../../../../../notifications/types';

export type TNotificationPrefsQuery = { NotificationPrefs: NotificationPrefs };

/** The reader's choices: what is mailed to them, their digest and its zone. */
const NotificationPrefsQuery = /* GraphQL */ `
  query NotificationPrefsQuery {
    NotificationPrefs {
      email
      digest
      timeZone
      slackId
    }
  }
`;

export default NotificationPrefsQuery;
