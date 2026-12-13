import { Option } from 'commander';

import { CHANGE_REASON_HEADER, encodeReason, readReason } from '@plitzi/sdk-shared/history';

import type { Command } from 'commander';

/** What only reads, and says no why: every other method writes the space. */
const READS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Why this run writes what it writes (`--reason`), said once for the command line and kept with each change, version and
 * release it makes — shown to the team beside it in the builder's Activity, as an agent's reason is.
 */
let runReason: string | undefined;

export const sayReason = (reason: string | undefined): void => {
  runReason = reason;
};

/** The header a request carries when it writes and the run gave a reason; none otherwise. */
export const reasonHeaders = (method: string | undefined): Record<string, string> =>
  runReason && !READS.has((method ?? 'GET').toUpperCase()) ? { [CHANGE_REASON_HEADER]: encodeReason(runReason) } : {};

/** `--reason <why>`, on the program: said once for any command that writes the space. */
export const reasonOption = (): Option =>
  new Option('--reason <why>', 'Why, in a line: kept with what the command writes to the space');

/** The run's `--reason`, kept for its writes — or the words to refuse it with when it is no line of text. */
export const takeReason = (action: Command): string | undefined => {
  const said = readReason(action.optsWithGlobals<{ reason?: string }>().reason);
  if (!said.ok) {
    return `--reason: ${said.error}`;
  }

  sayReason(said.reason);

  return undefined;
};
