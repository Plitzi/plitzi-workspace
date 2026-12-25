import { expect } from '@playwright/test';

import type { Page, TestInfo } from '@playwright/test';

/** A page that renders the right DOM while throwing in the console is not a page that works. React swallows a
 *  failing effect into a console error and keeps the last good tree on screen, which is exactly the class of bug
 *  a unit test never sees and a screenshot never shows — so every spec fails on one unless it says otherwise.
 *
 *  Opt out per spec with `test.use({ allowedConsoleErrors: [/pattern/] })`, and only for noise you have read. */
/** The one thing no spec has to opt out of, because no product code can produce it.
 *
 *  `504 (Outdated Optimize Dep)` comes from Vite and only from Vite: it is what a dev server answers to requests
 *  already in flight when it discovers a dependency it had not pre-bundled, before reloading the page. The
 *  `warm-up` project exists to make it happen before the specs rather than during them — but which runner runs
 *  that setup, and when, is Playwright's decision, and a test must not go red because of a decision made outside
 *  it. Narrow on purpose: this exact string, and nothing near it. */
const DEV_SERVER_REBUILD = /504 \(Outdated Optimize Dep\)/;

export const watchForPageErrors = (page: Page, allowed: RegExp[]): string[] => {
  const problems: string[] = [];

  const record = (entry: string) => {
    if (DEV_SERVER_REBUILD.test(entry) || allowed.some(pattern => pattern.test(entry))) {
      return;
    }

    problems.push(entry);
  };

  page.on('console', message => {
    if (message.type() === 'error') {
      record(`console.error: ${message.text()}`);
    }
  });

  page.on('pageerror', error => {
    record(`pageerror: ${error.message}`);
  });

  return problems;
};

/** React's "Maximum update depth exceeded" names no component: an effect that sets state on every render is told only
 *  by the JavaScript stack it is warned from, whose frames include the function that called `setState`. A spec failed
 *  on it about once in 150 runs and nothing said where — so the warning carries its stack into the console the guard
 *  reports. */
export const traceNestedUpdates = async (page: Page): Promise<void> => {
  await page.addInitScript(() => {
    const original = console.error.bind(console);
    console.error = (...args: unknown[]) => {
      if (typeof args[0] === 'string' && args[0].startsWith('Maximum update depth exceeded')) {
        original(`${args[0]}\n${String(new Error().stack)}`, ...args.slice(1));

        return;
      }

      original(...args);
    };
  });
};

/** A `ResizeObserver loop` is an `error` event of the window and no exception, so Playwright's `pageerror` never hears
 *  it: said in the console, the guard does. It is what observes an element resizing it, or still observing one that has
 *  left the page (a cleanup in `useEffect`, a paint after the commit that removed it). */
export const reportObserverLoops = async (page: Page): Promise<void> => {
  await page.addInitScript(() => {
    window.addEventListener('error', event => {
      if (event.message.startsWith('ResizeObserver loop')) {
        console.error(event.message);
      }
    });
  });
};

/** Reported only when the test would otherwise have passed. A spec that already failed has its own reason, and
 *  burying it under the console noise that failure caused helps nobody. */
export const assertNoPageErrors = (problems: string[], testInfo: TestInfo): void => {
  if (testInfo.errors.length) {
    return;
  }

  expect(problems, 'the page reported errors while rendering').toEqual([]);
};
