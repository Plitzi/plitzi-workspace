import { useTestsGate } from '@pmodules/Tests';

import { testsHint } from './helpers';

import type { Environment } from '@plitzi/sdk-shared';

export type PublishTestsOptions = {
  /** Whether there is a publish to wait for them: a domain chosen, and nothing else in its way. */
  ready: boolean;
  environment: Environment;
  /** The draft is kept as a version first: it is what goes out, as it is when the domain shows every save. */
  keepsFirst: boolean;
  revision: number | undefined;
  /** Set for later, it waits for them by itself: only what is known not to pass stops it now. */
  scheduling: boolean;
};

/** The space's tests on exactly what a publish would show, as `TestsGate` draws them, and whether they hold it back. */
const usePublishTests = ({ ready, environment, keepsFirst, revision, scheduling }: PublishTestsOptions) => {
  const gate = useTestsGate(
    !ready
      ? undefined
      : environment === 'main' || keepsFirst
        ? { draft: true }
        : revision
          ? { environment, revision }
          : undefined
  );

  return {
    despiteTests: gate.variables,
    refreshTests: gate.refresh,
    heldByTests: gate.blocked && !(scheduling && gate.standing?.state === 'playing'),
    shown: {
      standing: gate.standing,
      asking: gate.asking,
      holds: 'publish' as const,
      hint: scheduling ? 'It goes out at its time only if they pass.' : testsHint(gate.standing),
      despite: gate.despite,
      onDespite: gate.onDespite,
      onPlayAgain: gate.playAgain
    }
  };
};

export default usePublishTests;
