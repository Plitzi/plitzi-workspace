import { afterEach, describe, expect, it, vi } from 'vitest';

import { adviceLines, projectLogger } from './projectLog';

import type { ServerMessageLogEvent } from '@plitzi/sdk-kernel/types';

const event = (given: Partial<ServerMessageLogEvent> = {}): ServerMessageLogEvent => ({
  kind: 'message',
  level: 'warn',
  scope: 'CSP',
  message: 'something',
  ok: true,
  timestamp: new Date(2026, 0, 2, 9, 5, 7).toISOString(),
  traceId: 'abc',
  ...given
});

const advice = { code: 'a-code', message: 'A thing', fix: 'Do this', times: 1, lastAt: '2026-01-02T09:05:07.000Z' };

describe('the log of a server somebody develops with', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('says the time of each line and no trace, which --verbose says', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    projectLogger({ verbose: false, adviceShown: false })(event());
    projectLogger({ verbose: true, adviceShown: false })(event());

    expect(warn.mock.calls).toEqual([['09:05:07 [CSP] something'], ['09:05:07 [CSP] something trace=abc']]);
  });

  // Shown at the foot of the terminal, it is not a line above it too; anywhere else the line is all there is.
  it('says what is worth changing as a line with its fix, unless the live screen shows it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const said = event({ advice: { code: 'a-code', fix: 'Do this' } });

    projectLogger({ verbose: false, adviceShown: true })(said);
    expect(warn).not.toHaveBeenCalled();

    projectLogger({ verbose: false, adviceShown: false })(said);
    expect(warn).toHaveBeenCalledWith('09:05:07 [CSP] something. Fix: Do this');
  });

  it('lists what is worth changing once each, with where and how often', () => {
    expect(adviceLines([])).toEqual([]);
    expect(adviceLines([advice, { ...advice, at: '/a.js:3', times: 4 }])).toEqual([
      '',
      '2 things to improve',
      '! A thing',
      '  Fix: Do this',
      '! A thing — /a.js:3 (4 times)',
      '  Fix: Do this'
    ]);
    expect(adviceLines([advice])[1]).toBe('1 thing to improve');
  });
});
