import { test } from '@playwright/test';

import { warmUpDevServers } from './warmUp';

/** The setup project every category depends on. Written with Playwright's own `test` rather than the suite's: the
 *  fixtures fail a test on any console error, and a page loaded only to warm its server is not what they are for.
 *
 *  It shows up in the UI as a step of its own, so the wait is legible instead of looking like a hang. */
test('dev servers have served their first page', async () => {
  test.setTimeout(300_000);

  await warmUpDevServers();
});
