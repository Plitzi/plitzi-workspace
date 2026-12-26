import { testAccountOf } from '@plitzi/sdk-shared/auth';

import type { SSRRequest } from '@plitzi/sdk-kernel/types';
import type { Schema, SignedInTestAccount } from '@plitzi/sdk-shared';

/** The query parameter the test page asks each page of its frame with: the test account the journey plays as. */
export const TEST_ACCOUNT_PARAM = '__as';

/**
 * The test account a page of a test runner's session is drawn as. The page is sent as that visitor would get it: drawn
 * for a guest, a page for signed-in visitors came with nothing in it, and signing in on it afterwards showed it blank.
 * It holds no session — what the page asks the server for is answered as to a guest. Only ever read for such a session.
 */
export const requestTestAccount = (
  req: SSRRequest,
  space: Pick<Schema, 'tests' | 'settings'>
): SignedInTestAccount | undefined => {
  const id = req.query[TEST_ACCOUNT_PARAM];

  return id ? testAccountOf(space, id) : undefined;
};
