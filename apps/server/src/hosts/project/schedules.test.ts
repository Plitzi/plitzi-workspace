import { describe, expect, it } from 'vitest';

import { unzonedSchedules } from './schedules';

import type { ActionEntry } from '@plitzi/sdk-shared';

const action = (id: string, params: Record<string, string>): ActionEntry =>
  ({
    id,
    document: { name: id, nodes: { start: { id: 'start', type: 'trigger', action: 'schedule', params } } }
  }) as unknown as ActionEntry; // The parts of an action a schedule is read off.

/** What a project's server says as it starts, of each schedule that runs on UTC's clock without saying so. */
describe('a project’s schedules that name no time zone', () => {
  it('are each action with one, and its cron, told what to write', () => {
    const said = unzonedSchedules([
      action('remind-renewals', { cron: '0 8 * * *' }),
      action('suspend-unpaid', { cron: '17 * * * *', timezone: 'Europe/Madrid' }),
      action('nightly', { cron: '0 3 * * *', timezone: 'UTC' })
    ]);

    expect(said).toHaveLength(1);
    expect(said[0]).toContain('remind-renewals');
    expect(said[0]).toContain('0 8 * * *');
    expect(said[0]).toContain('Europe/Madrid');
  });
});
