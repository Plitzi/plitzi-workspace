// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { e2e } from './define';
import { runE2eTest } from './run';
import { createFramePage } from '../frame';

import type { E2eRunOptions } from './run';

const none = () => Promise.resolve();

const page = createFramePage({
  view: () => window,
  address: () => '/',
  goto: () => Promise.resolve(true),
  goBack: () => Promise.resolve(true),
  reload: () => Promise.resolve(true),
  on: () => undefined,
  off: () => undefined,
  route: none,
  clock: { install: none, runFor: none },
  setViewportSize: none,
  emulateMedia: none
});

/** Longer than the test may last: only a stop ends the wait. */
const FOREVER_MS = 60_000;

const run = (steps: Parameters<typeof e2e.test>[0]['steps'], options: Partial<E2eRunOptions>) =>
  runE2eTest(page, e2e.test({ id: 'greets', title: 'Greets', page: '/', steps }), {
    origin: 'http://127.0.0.1',
    open: none,
    expectMs: FOREVER_MS,
    ...options
  });

beforeEach(() => {
  document.body.innerHTML = '<div data-hydrated><p data-plitzi-el="greeting">Hello</p></div>';
  Object.assign(Element.prototype, { checkVisibility: () => true });
});

afterEach(() => {
  Reflect.deleteProperty(Element.prototype, 'checkVisibility');
  document.body.innerHTML = '';
});

describe('a run stopped by whoever plays it', () => {
  it('ends the expectation still looking at once: not played, the steps after it neither, and nothing failed', async () => {
    const controller = new AbortController();
    const stopSoon = () => {
      setTimeout(() => {
        controller.abort();
      }, 150);

      return Promise.resolve();
    };
    const result = await run([e2e.expectText('greeting', 'Goodbye'), e2e.expectText('greeting', 'Hello')], {
      signal: controller.signal,
      beforeStep: stopSoon
    });

    expect(result).toMatchObject({ ok: false, stopped: true });
    expect(result.steps.map(({ notRun, read }) => ({ notRun, read }))).toEqual([
      { notRun: true, read: undefined },
      { notRun: true, read: undefined }
    ]);
  });

  it('says what failed as failed when nobody stopped it', async () => {
    const result = await run([e2e.expectText('greeting', 'Goodbye')], {
      signal: new AbortController().signal,
      expectMs: 0
    });

    expect(result.stopped).toBeUndefined();
    expect(result.steps[0].read).toContain('it reads "Hello"');
  });

  it('is stopped, not failed, when the page it was opening never came', async () => {
    const controller = new AbortController();
    const result = await run([e2e.expectText('greeting', 'Hello')], {
      signal: controller.signal,
      open: () => {
        controller.abort();

        return Promise.reject(new Error('the canvas is gone'));
      }
    });

    expect(result).toMatchObject({ ok: false, stopped: true });
    expect(result.problem).toBeUndefined();
  });
});
