import { createFrameVisit, runE2eTest } from '@plitzi/sdk-authoring';

import { TEST_ACCOUNT_PARAM } from './testAccount';

import type { E2eResult, E2eStepResult, PageWindow } from '@plitzi/sdk-authoring';
import type { E2eTest, Schema } from '@plitzi/sdk-shared';

/**
 * What runs in the test page (`handleTestPage`): a journey played on the space's pages in the frame, by the player the
 * builder's canvas is played with. Bundled whole into the page as the server is built, so nothing it needs is installed
 * where the server runs.
 */

export interface PlitziTests {
  /** Each page of the frame, saying its window first thing in its head (`views/inline/testFrame.js`). */
  born: (view: PageWindow) => void;
  /** One journey played: every step told as it ends — and waited for, so a picture is of the page as it left it. */
  play: (test: E2eTest, told?: (step: E2eStepResult, index: number) => Promise<unknown>) => Promise<E2eResult>;
}

declare global {
  interface Window {
    plitziTests?: PlitziTests;
  }
}

const frame = document.querySelector('iframe');
const space = document.getElementById('space')?.textContent;
if (!frame || !space) {
  throw new Error('The test page was served without its frame or its space.');
}

/** The test account of the journey being played, which the server draws its pages as; none, a guest. */
let playingAs: string | undefined;

/** What names the draft, and the space on a host that serves many: the test page's own address, on every page it opens. */
const addressOf = (url: string): string => {
  const address = new URL(url);
  if (playingAs !== undefined) {
    address.searchParams.set(TEST_ACCOUNT_PARAM, playingAs);
  }

  new URLSearchParams(window.location.search).forEach((value, name) => {
    if (!address.searchParams.has(name)) {
      address.searchParams.set(name, value);
    }
  });

  return address.href;
};

/** The address without it: what a visitor's own bar would show. */
const shownAs = (address: string): string => {
  const shown = new URL(address);
  new URLSearchParams(window.location.search).forEach((_value, name) => {
    shown.searchParams.delete(name);
  });
  shown.searchParams.delete(TEST_ACCOUNT_PARAM);

  return shown.href;
};

const visit = createFrameVisit({ frame, addressOf, shownAs });
// The draft's document, as this server wrote it in the page.
const drafted = JSON.parse(space) as Schema;

window.plitziTests = {
  born: visit.born,
  play: (test, told) => {
    playingAs = test.as;

    return runE2eTest(visit.page, test, {
      origin: window.location.origin,
      space: drafted,
      onStep: async (_page, step, index) => {
        await told?.(step, index);

        return undefined;
      }
    });
  }
};
