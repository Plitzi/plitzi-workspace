import type { SSRRequest, SSRResponseHelpers } from '../types';
import type { SSRUser } from '@plitzi/sdk-shared';

/**
 * Who a request is, as every server that serves a space asks it (docs/en/server-packages.md): one object, so a page server and a
 * worker are configured with the same answer. `createAuth` makes one (`ssrIdentityAdapters`); a deployment with its own
 * accounts writes its own. Absent, every request is a guest's.
 */
export type RequestIdentity = {
  /**
   * The person a request carries a live session for, with the roles and permissions it was granted; else nobody. With
   * `res`, a session cookie found over for good is cleared on it (`IdentityAdapter.getUser`).
   */
  getUser: (req: SSRRequest, res?: SSRResponseHelpers) => Promise<SSRUser | undefined>;
  /**
   * Told of an account given something to hold by what this process did — the owner of a tenant it created — so its
   * sessions answer it now, not as they were when they began. `createAuth` gives it where it keeps the sessions.
   */
  accountChanged?: (accountId: number) => Promise<void>;
};
