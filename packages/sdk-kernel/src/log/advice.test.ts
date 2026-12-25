import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { configureServerLog, forgetAdvice, onAdvice, readAdvice, renderLogEvent, serverLog } from './index';

import type { ServerLogger } from '../types';

const advice = { code: 'a-code', message: 'A thing', fix: 'Do this' };

describe('what a server says is worth changing', () => {
  const sink = vi.fn<ServerLogger>();

  beforeEach(() => {
    vi.useFakeTimers();
    forgetAdvice();
    sink.mockClear();
    configureServerLog({ level: 'warn', logger: sink });
  });
  afterEach(() => {
    vi.useRealTimers();
    forgetAdvice();
  });

  it('is said once an hour however often it is met, and counted each time', () => {
    serverLog.advise('CSP', advice);
    serverLog.advise('CSP', advice);
    expect(sink).toHaveBeenCalledTimes(1);
    expect(renderLogEvent(sink.mock.calls[0][0])).toBe('[CSP] A thing. Fix: Do this');
    expect(readAdvice()).toMatchObject([{ ...advice, times: 2 }]);

    vi.advanceTimersByTime(60 * 60 * 1000);
    serverLog.advise('CSP', advice);
    expect(sink).toHaveBeenCalledTimes(2);
    expect(readAdvice()[0].times).toBe(3);
  });

  it('is one thing by its code and what it is about', () => {
    serverLog.advise('CSP', { ...advice, subject: 'one' });
    serverLog.advise('CSP', { ...advice, subject: 'two' });

    expect(readAdvice()).toHaveLength(2);
    expect(readAdvice()[0]).not.toHaveProperty('subject');
  });

  // A browser names the script one time and leaves it out the next: the same thing, and where it is stays known.
  it('keeps where it was met when it is met again without saying', () => {
    serverLog.advise('CSP', advice);
    serverLog.advise('CSP', { ...advice, at: '/a.js:3' });
    serverLog.advise('CSP', advice);

    expect(readAdvice()).toMatchObject([{ at: '/a.js:3', times: 3 }]);
  });

  it('tells who listens of the whole list, until they stop', () => {
    const heard = vi.fn();
    const stop = onAdvice(heard);
    serverLog.advise('CSP', advice);
    stop();
    serverLog.advise('CSP', advice);

    expect(heard).toHaveBeenCalledTimes(1);
    expect(heard.mock.calls[0][0]).toMatchObject([{ code: 'a-code', times: 1 }]);
  });

  // Anyone may post a browser's report: made-up ones fill neither the log nor the memory.
  it('says a hundred new things a minute at most, and keeps none past them', () => {
    for (let index = 0; index < 500; index++) {
      serverLog.advise('CSP', { ...advice, subject: String(index) });
    }

    expect(sink).toHaveBeenCalledTimes(100);
    expect(readAdvice()).toHaveLength(100);
  });
});
