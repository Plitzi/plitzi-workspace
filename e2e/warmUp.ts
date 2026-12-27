import { chromium } from '@playwright/test';

import { targets } from './targets';

import type { Target } from './targets';
import type { Browser } from '@playwright/test';

/** Pays the cost of a dev server's first page load, once, before any spec runs: Vite transforms every module of the
 *  graph on the first request for it, which on a busy machine is longer than a spec waits for its first element.
 *
 *  Only that. Its dependencies are bundled before it listens, and one it finds later fails the run — see
 *  `globalTeardown.ts`.
 *
 *  This runs as a **setup project** the categories depend on, not as `globalSetup`: both work from the command line,
 *  and only the setup project also runs in UI mode. */

/** Which servers to warm, handed over by the config rather than recomputed here: the selection is read off the
 *  command line, and a worker process does not have the command line the run was started with. */
export const WARM_UP_ENV = 'PLITZI_WARM_UP';

const visit = async (browser: Browser, target: Target): Promise<void> => {
  const page = await browser.newPage({ ignoreHTTPSErrors: true });

  try {
    await page.goto(target.origin, { waitUntil: 'networkidle', timeout: 120_000 });
  } catch {
    // Best effort. A target that cannot finish loading — no backend to answer it, nothing at that origin yet —
    // still had its modules transformed on the way, which is the whole of what this is for.
  }

  await page.close();
};

export const warmUpDevServers = async (): Promise<void> => {
  const ids = (process.env[WARM_UP_ENV] ?? '').split(',').filter(Boolean);
  const cold = targets.filter(target => ids.includes(target.id));

  if (!cold.length) {
    return;
  }

  const browser = await chromium.launch();
  await Promise.all(cold.map(target => visit(browser, target)));
  await browser.close();
};
