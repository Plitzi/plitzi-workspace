import { serverLog } from '@plitzi/sdk-kernel/log';
import { scheduleWithoutZone } from '@plitzi/sdk-shared/actions';
import { SERVER_OPTIONS_FILE, TAKEN_TENANTS_FILE } from '@plitzi/sdk-shared/project';

import type { Advice } from '@plitzi/sdk-kernel/log';
import type { ActionEntry } from '@plitzi/sdk-shared';
import type { LayoutFinding } from '@plitzi/sdk-shared/project';

/**
 * Each schedule that names no time zone: it fires on UTC's clock, which is a choice to make, never one to fall into
 * (`scheduleWithoutZone`). UTC is said with `timezone: 'UTC'`.
 */
const unzoned = (actions: readonly ActionEntry[]): Advice[] =>
  actions.flatMap(entry =>
    Object.values(entry.document.nodes).flatMap(node => {
      const params = node.params; // A trigger's params are its fields by name.
      const cron = typeof params.cron === 'string' ? params.cron : '';
      const timezone = typeof params.timezone === 'string' ? params.timezone.trim() : '';
      if (node.type !== 'trigger' || node.action !== 'schedule' || !cron || timezone) {
        return [];
      }

      const { message, hint } = scheduleWithoutZone(cron);

      return [
        {
          code: 'schedule-no-timezone',
          subject: `${entry.id}|${cron}`,
          message: `"${entry.id}": ${message}`,
          fix: hint
        }
      ];
    })
  );

/**
 * What a project's server finds worth changing as it starts, gathered along the way and said together once the port
 * answers (`say`): before that nothing says at what level, and a start that fails has one thing to report.
 */
export const startupAdvice = () => {
  const found: { scope: string; advice: Advice }[] = [];
  const add = (scope: string, advice: Advice): void => {
    found.push({ scope, advice });
  };

  return {
    layout: (findings: readonly LayoutFinding[]): void =>
      findings.forEach(({ code, file, message, fix }) => add('layout', { code, subject: file, message, fix, file })),
    takenTenantsUnread: (problem: string): void =>
      add('tenants', {
        code: 'taken-tenants-unread',
        message: `${TAKEN_TENANTS_FILE} ${problem}: no tenant taken out of Plitzi is served`,
        fix: 'Correct the file, or take it out again with plitzi create --from',
        file: TAKEN_TENANTS_FILE
      }),
    takenTenantsUnserved: (): void =>
      add('tenants', {
        code: 'taken-tenants-unserved',
        message: `The tenants this space was taken out of Plitzi with (${TAKEN_TENANTS_FILE}) are not served: adapters.tenants keeps this space's tenants`,
        fix: `Put them in the backend adapters.tenants reads (${SERVER_OPTIONS_FILE}), or take that adapter out`,
        file: SERVER_OPTIONS_FILE
      }),
    tenantsUnused: (): void =>
      add('tenants', {
        code: 'tenants-unused',
        message: 'adapters.tenants is not used: this space is read from Plitzi, which resolves its tenants itself',
        fix: `Take adapters.tenants out of ${SERVER_OPTIONS_FILE}`,
        file: SERVER_OPTIONS_FILE
      }),
    authUnused: (): void =>
      add('auth', {
        code: 'auth-unused',
        message:
          'auth is not used: it says how the credentials of adapters.users are made, and there is no adapters.users',
        fix: `Add adapters.users in ${SERVER_OPTIONS_FILE}, or take auth out of it`,
        file: SERVER_OPTIONS_FILE
      }),
    unzonedSchedules: (actions: readonly ActionEntry[]): void =>
      unzoned(actions).forEach(advice => add('actions', advice)),
    unnamedByCertificate: (addresses: readonly string[]): void =>
      add('tls', {
        code: 'certificate-names-no-address',
        message: `The certificate does not name ${addresses.join(', ')}: a device that opens it there is refused`,
        fix: 'plitzi cert — it makes one for this machine as it is now; then start the server again'
      }),
    say: (): void => found.forEach(({ scope, advice }) => serverLog.advise(scope, advice))
  };
};
