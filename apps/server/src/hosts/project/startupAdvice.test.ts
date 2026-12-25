import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { configureServerLog, forgetAdvice, readAdvice } from '@plitzi/sdk-kernel/log';

import { startupAdvice } from './startupAdvice';

import type { ActionEntry } from '@plitzi/sdk-shared';

const action = (id: string, params: Record<string, string>): ActionEntry =>
  ({
    id,
    document: { name: id, nodes: { start: { id: 'start', type: 'trigger', action: 'schedule', params } } }
  }) as unknown as ActionEntry; // The parts of an action a schedule is read off.

/** What a project's server says as it starts of what is worth changing. */
describe('what a project’s server finds as it starts', () => {
  beforeEach(() => {
    forgetAdvice();
    configureServerLog({ level: 'silent' });
  });
  afterEach(forgetAdvice);

  it('is each schedule with no time zone, and its cron, told what to write', () => {
    const advice = startupAdvice();
    advice.unzonedSchedules([
      action('remind-renewals', { cron: '0 8 * * *' }),
      action('suspend-unpaid', { cron: '17 * * * *', timezone: 'Europe/Madrid' }),
      action('nightly', { cron: '0 3 * * *', timezone: 'UTC' })
    ]);
    expect(readAdvice()).toEqual([]);

    advice.say();

    expect(readAdvice()).toHaveLength(1);
    expect(readAdvice()[0]).toMatchObject({
      code: 'schedule-no-timezone',
      message: expect.stringMatching(/"remind-renewals": "0 8 \* \* \*" names no time zone/) as string,
      fix: expect.stringContaining('Europe/Madrid') as string
    });
  });

  it('is a certificate that names an old address, with the command that makes one', () => {
    const advice = startupAdvice();
    advice.unnamedByCertificate(['192.168.1.20']);
    advice.say();

    expect(readAdvice()[0]).toMatchObject({
      code: 'certificate-names-no-address',
      message: 'The certificate does not name 192.168.1.20: a device that opens it there is refused',
      fix: expect.stringMatching(/^plitzi cert —/) as string
    });
  });
});
