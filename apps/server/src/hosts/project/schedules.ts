import { scheduleWithoutZone } from '@plitzi/sdk-shared/actions';

import type { ActionEntry } from '@plitzi/sdk-shared';

/**
 * What a project's server says as it starts of each schedule that names no time zone: it fires on UTC's clock, which
 * is a choice to make, never one to fall into (`scheduleWithoutZone`). A warning — UTC is said with `timezone: 'UTC'`.
 */
export const unzonedSchedules = (actions: readonly ActionEntry[]): string[] =>
  actions.flatMap(entry =>
    Object.values(entry.document.nodes).flatMap(node => {
      const params = node.params; // A trigger's params are its fields by name.
      const cron = typeof params.cron === 'string' ? params.cron : '';
      const timezone = typeof params.timezone === 'string' ? params.timezone.trim() : '';
      if (node.type !== 'trigger' || node.action !== 'schedule' || !cron || timezone) {
        return [];
      }

      const { message, hint } = scheduleWithoutZone(cron);

      return [`[actions] "${entry.id}": ${message}. ${hint}.`];
    })
  );
