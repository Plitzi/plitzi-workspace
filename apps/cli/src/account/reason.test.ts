import { Command } from 'commander';
import { afterEach, describe, expect, it } from 'vitest';

import { CHANGE_REASON_HEADER, CHANGE_REASON_MAX } from '@plitzi/sdk-shared/history';

import { reasonHeaders, reasonOption, sayReason, takeReason } from './reason';

/** A program with the run's `--reason` and one subcommand that writes, as `plitzi` has them. */
const run = async (argv: string[]): Promise<string | undefined> => {
  const program = new Command().exitOverride().addOption(reasonOption());
  let refused: string | undefined;
  program.command('push').action((_options: unknown, action: Command) => {
    refused = takeReason(action);
  });
  await program.parseAsync(argv, { from: 'user' });

  return refused;
};

afterEach(() => sayReason(undefined));

describe('a run’s --reason', () => {
  it('goes with the writes alone, URI-encoded', () => {
    sayReason('Campaña de primavera');
    expect(reasonHeaders('PUT')).toEqual({ [CHANGE_REASON_HEADER]: encodeURIComponent('Campaña de primavera') });
    expect(reasonHeaders('GET')).toEqual({});
    expect(reasonHeaders(undefined)).toEqual({});
  });

  it('is taken before or after the command, and refused when it is no line', async () => {
    expect(await run(['--reason', 'The client asked', 'push'])).toBeUndefined();
    expect(reasonHeaders('POST')).toEqual({ [CHANGE_REASON_HEADER]: 'The%20client%20asked' });
    expect(await run(['push', '--reason', 'Fixed the form'])).toBeUndefined();
    expect(reasonHeaders('POST')).toEqual({ [CHANGE_REASON_HEADER]: 'Fixed%20the%20form' });
    expect(await run(['push', '--reason', 'x'.repeat(CHANGE_REASON_MAX + 1)])).toMatch(/^--reason: /);
  });

  it('says nothing when none was given', async () => {
    expect(await run(['push'])).toBeUndefined();
    expect(reasonHeaders('POST')).toEqual({});
  });
});
