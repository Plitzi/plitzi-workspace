import chalk from 'chalk';

import { isRecord } from '@plitzi/sdk-shared/helpers';

import { ask, refusalOf } from './releases';
import { connectToSpace } from '../account/account';
import { fail } from '../shared/terminal';

import type { AccountOptions } from '../account/account';

/**
 * `plitzi space maintenance [on | off]`: one environment of the space under maintenance — its visitors drawn its
 * maintenance page with a 503, nothing of it run — and open again; with neither, where each environment stands. The
 * builder's switch, for a terminal, a release script or an agent, held to the same rules on the platform.
 */

export const MAINTENANCE_ENVIRONMENTS = ['main', 'development', 'staging', 'production'] as const;

export interface MaintenanceOptions extends AccountOptions {
  environment?: string;
  message?: string;
  until?: string;
  json?: boolean;
}

type Held = { environment: string; maintenance?: { since?: string; until?: string; message?: string; by?: string } };

const isHeld = (value: unknown): value is Held => isRecord(value) && typeof value.environment === 'string';

/** One environment under maintenance, in a line: since when, until when, what it says, who began it. */
export const heldLine = ({ environment, maintenance }: Held): string =>
  maintenance?.since
    ? `${chalk.bold(environment)} is under maintenance since ${maintenance.since}${maintenance.until ? `, until ${maintenance.until}` : ''}${maintenance.by ? ` (by ${maintenance.by})` : ''}${maintenance.message ? ` — "${maintenance.message}"` : ''}`
    : `${chalk.bold(environment)} is open`;

export const maintenance = async (action: string | undefined, options: MaintenanceOptions): Promise<void> => {
  if (action !== undefined && action !== 'on' && action !== 'off') {
    fail(
      'bad-value',
      `It is plitzi space maintenance on, off — or neither, for where each environment stands — not ${action}.`
    );

    return;
  }

  const environment = options.environment ?? 'production';
  if (action && !MAINTENANCE_ENVIRONMENTS.some(known => known === environment)) {
    fail('bad-value', `--environment is one of ${MAINTENANCE_ENVIRONMENTS.join(', ')} — not ${environment}.`);

    return;
  }

  if (options.until !== undefined && Number.isNaN(Date.parse(options.until))) {
    fail('bad-value', `--until is an ISO 8601 moment — 2026-12-06T10:00Z — not ${options.until}.`);

    return;
  }

  const connection = await connectToSpace(options, 'to put under maintenance');
  if (!connection) {
    return;
  }

  if (action === undefined) {
    const answer = await ask(connection, '/maintenance');
    const listed: unknown = isRecord(answer?.data) ? answer.data.environments : undefined;
    if (!answer || answer.status !== 200 || !Array.isArray(listed)) {
      if (answer) {
        fail('refused-by-platform', refusalOf(answer.data, answer.status));
      }

      return;
    }

    const held = (listed as unknown[]).filter(isHeld); // A JSON array: each item checked.
    console.log(
      options.json
        ? JSON.stringify({ environments: held })
        : held.length === 0
          ? 'No environment is under maintenance. Put one: plitzi space maintenance on --environment production'
          : held.map(heldLine).join('\n')
    );

    return;
  }

  const answer =
    action === 'on'
      ? await ask(connection, '/maintenance', {
          method: 'POST',
          body: {
            environment,
            ...(options.message ? { message: options.message } : {}),
            ...(options.until ? { until: options.until } : {})
          }
        })
      : await ask(connection, `/maintenance/${encodeURIComponent(environment)}`, { method: 'DELETE' });
  if (!answer) {
    return;
  }

  const expected = action === 'on' ? 201 : 200;
  if (answer.status !== expected) {
    fail('refused-by-platform', refusalOf(answer.data, answer.status));

    return;
  }

  if (options.json) {
    console.log(JSON.stringify(answer.data));

    return;
  }

  if (action === 'off') {
    console.log(`${chalk.bold(environment)} is open again: every visitor served, every run started as before.`);

    return;
  }

  const link = isRecord(answer.data) && typeof answer.data.link === 'string' ? answer.data.link : undefined;
  const token = isRecord(answer.data) && typeof answer.data.token === 'string' ? answer.data.token : undefined;
  console.log(
    [
      `${chalk.bold(environment)} is under maintenance: its visitors see its maintenance page, and nothing of it runs.`,
      ...(link
        ? [`Whoever should see it as it is meanwhile opens ${link} — said this once.`]
        : token
          ? [`The link's token, for whoever should see it as it is: ?plitzi-maintenance=${token} — said this once.`]
          : []),
      `Open it again: plitzi space maintenance off --environment ${environment}`
    ].join('\n')
  );
};
