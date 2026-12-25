// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createFrameClock } from './clock';

import type { PageWindow } from '../e2e';

const reported = vi.fn();
const START = Date.UTC(2026, 9, 25, 20);

/** A page's window of its own: what the clock holds is changed on it. */
const pageWindow = (): PageWindow => {
  const frame = document.createElement('iframe');
  document.body.append(frame);
  // jsdom's window is typed without its globals; it is a page's own.
  const view = frame.contentWindow as unknown as PageWindow;

  return Object.assign(view, { reportError: reported });
};

const held = async (): Promise<{ clock: ReturnType<typeof createFrameClock>; view: PageWindow }> => {
  const clock = createFrameClock();
  await clock.install({ time: START });
  const view = pageWindow();
  clock.hold(view);

  return { clock, view };
};

/** The time read is where it was put and no more than a slow machine's moment on. */
const nearly = (read: number, expected: number): void => {
  expect(read - expected).toBeGreaterThanOrEqual(0);
  expect(read - expected).toBeLessThan(2000);
};

describe('the clock of a journey’s pages', () => {
  afterEach(() => {
    document.body.replaceChildren();
    reported.mockClear();
  });

  it('starts where it is held, however the page reads it, and leaves a date it is given alone', async () => {
    const { view } = await held();

    nearly(view.Date.now(), START);
    nearly(new view.Date().getTime(), START);
    expect(new view.Date(5).getTime()).toBe(5);
    expect(new view.Date(5)).toBeInstanceOf(view.Date);
  });

  it('fires every timer due by the time it is moved to, in their order, one started meanwhile too', async () => {
    const { clock, view } = await held();
    const said: string[] = [];
    view.setInterval(() => said.push('minute'), 60_000);
    view.setTimeout(() => {
      said.push('late');
      view.setTimeout(() => said.push('later'), 1000);
    }, 90_000);
    view.setTimeout(() => said.push('never'), 600_000);
    await clock.runFor(180_000);

    expect(said).toEqual(['minute', 'late', 'later', 'minute', 'minute']);
    nearly(view.Date.now(), START + 180_000);
  });

  it('fires none that was cleared, and goes on past one that throws, said as the page’s own', async () => {
    const { clock, view } = await held();
    const run = vi.fn();
    view.clearTimeout(view.setTimeout(run, 1000));
    view.clearInterval(view.setInterval(run, 1000));
    view.setTimeout(() => {
      throw new Error('broken');
    }, 1000);
    const after = vi.fn();
    view.setTimeout(after, 2000);
    await clock.runFor(5000);

    expect(run).not.toHaveBeenCalled();
    expect(reported).toHaveBeenCalledTimes(1);
    expect(after).toHaveBeenCalledTimes(1);
  });

  it('is kept from page to page', async () => {
    const { clock } = await held();
    await clock.runFor(60_000);
    const next = pageWindow();
    clock.hold(next);

    nearly(next.Date.now(), START + 60_000);
  });

  it('leaves a page alone until it is held', () => {
    const view = pageWindow();
    const { Date: browsers } = view;
    createFrameClock().hold(view);

    expect(view.Date).toBe(browsers);
  });
});
