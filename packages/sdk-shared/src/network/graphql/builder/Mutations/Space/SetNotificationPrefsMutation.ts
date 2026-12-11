import type { NotificationPrefs } from '../../../../../notifications/types';

export type TSetNotificationPrefsMutation = NotificationPrefs;

/** The reader's choices changed: only what is named. */
const SetNotificationPrefsMutation = /* GraphQL */ `
  mutation SetNotificationPrefsMutation($email: Json, $digest: String, $timeZone: String) {
    SetNotificationPrefs(email: $email, digest: $digest, timeZone: $timeZone) {
      email
      digest
      timeZone
    }
  }
`;

export default SetNotificationPrefsMutation;
