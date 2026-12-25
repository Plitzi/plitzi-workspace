import { consoleLoggerOf, renderLogEvent, renderLogLine } from '@plitzi/sdk-kernel/log';

import type { ServerLogger } from '@plitzi/sdk-kernel/types';
import type { ServerAdvice } from '@plitzi/sdk-shared/project';

/** The live screen's part that says what is worth changing. */
export const ADVICE_PART = 'advice';

/** What is worth changing, as the live screen says it: each thing once, what to change, and how often it was met. */
export const adviceLines = (list: readonly ServerAdvice[]): string[] =>
  list.length === 0
    ? []
    : [
        '',
        `${String(list.length)} thing${list.length === 1 ? '' : 's'} to improve`,
        ...list.flatMap(({ message, at, fix, times }) => [
          `! ${message}${at ? ` — ${at}` : ''}${times > 1 ? ` (${String(times)} times)` : ''}`,
          `  Fix: ${fix}`
        ])
      ];

/**
 * The log of a server somebody is developing with: the time of each line, for what was said before a save and after,
 * and no trace, which matches lines across the instances of a deployment — `verbose` says it. What the live screen
 * already shows (`adviceShown`) is not a line too.
 */
export const projectLogger = ({ verbose, adviceShown }: { verbose: boolean; adviceShown: boolean }): ServerLogger => {
  const print = consoleLoggerOf(
    event =>
      `${new Date(event.timestamp).toTimeString().slice(0, 8)} ${verbose ? renderLogEvent(event) : renderLogLine(event)}`
  );

  return event => {
    if (!(adviceShown && event.kind === 'message' && event.advice)) {
      print(event);
    }
  };
};
