import Button from '@plitzi/plitzi-ui/Button';
import clsx from 'clsx';
import { useCallback, useId, useState } from 'react';

import { CHANGE_REASON_MAX } from '@plitzi/sdk-shared/history';
import { standingLine, testsHold } from '@plitzi/sdk-shared/spaceTests';

import { FAILURES_SHOWN, GO_ON_WORDS, STANDING_MARK } from './helpers';

import type { TestsStanding } from '@plitzi/sdk-shared/spaceTests';
import type { ChangeEvent } from 'react';

export type TestsGateProps = {
  standing: TestsStanding | undefined;
  asking: boolean;
  /** What waits for them, as the button to go on says it; none where they are only told. */
  holds?: keyof typeof GO_ON_WORDS;
  /** Said under the line: what they hold back here, or that they hold nothing. */
  hint?: string;
  despite?: string;
  onDespite?: (why: string) => void;
  onPlayAgain: () => void;
};

/**
 * The space's own tests beside what they hold back — a publish, a version, a merge —: how they stand on exactly what
 * goes out, live while they are played, and which do not pass. Then what a person can do: have them played again, or go
 * on writing why. Nothing at all for a space with no tests.
 */
const TestsGate = ({ standing, asking, holds, hint, despite = '', onDespite, onPlayAgain }: TestsGateProps) => {
  const why = useId();
  const [goingOn, setGoingOn] = useState(false);
  const handleGoOn = useCallback(() => setGoingOn(true), []);
  const handleWait = useCallback(() => {
    setGoingOn(false);
    onDespite?.('');
  }, [onDespite]);
  const handleWhy = useCallback((event: ChangeEvent<HTMLInputElement>) => onDespite?.(event.target.value), [onDespite]);

  if (asking) {
    return (
      <p role="status" className="text-ui-fg-subtle flex items-center gap-2 text-xs">
        <i aria-hidden className="fa-solid fa-spinner fa-spin" />
        Checking the space’s tests…
      </p>
    );
  }

  if (!standing || standing.state === 'none') {
    return null;
  }

  const { state, failures, journeys, played } = standing;
  const mayGoOn = holds !== undefined && onDespite !== undefined && !testsHold(standing);

  return (
    <div className="border-ui-line flex flex-col gap-2 rounded-lg border px-2.5 py-2 text-xs">
      <div className="flex items-start gap-2">
        <i aria-hidden className={clsx('mt-0.5 w-3.5 shrink-0 text-center', STANDING_MARK[state])} />
        <div className="flex min-w-0 grow flex-col gap-0.5">
          <span role="status" className="text-ui-fg font-medium wrap-anywhere">
            {standingLine(standing)}
          </span>
          {hint && <span className="text-ui-fg-subtle">{hint}</span>}
        </div>
        {/* Failing before any journey was played, playing them again would say the same. */}
        {(state === 'notRun' || (state === 'failed' && played > 0)) && (
          <Button size="xs" intent="secondary" className="shrink-0" onClick={onPlayAgain}>
            Play again
          </Button>
        )}
      </div>
      {state === 'playing' && journeys > 0 && (
        <div
          role="progressbar"
          aria-label="Tests played"
          aria-valuemin={0}
          aria-valuemax={journeys}
          aria-valuenow={played}
          className="bg-ui-hover h-1 overflow-hidden rounded-full"
        >
          <div
            className="bg-primary-500 h-full rounded-full motion-safe:transition-[width]"
            style={{ width: `${String((played / journeys) * 100)}%` }}
          />
        </div>
      )}
      {failures.length > 0 && (
        <ul className="flex flex-col gap-1 pl-5.5">
          {failures.slice(0, FAILURES_SHOWN).map(({ id, title, said }) => (
            <li key={id ?? said} className="flex flex-col">
              <span className="text-ui-fg font-medium">{title}</span>
              <span className="text-ui-fg-subtle wrap-anywhere">{said}</span>
            </li>
          ))}
          {failures.length > FAILURES_SHOWN && (
            <li className="text-ui-fg-subtle">{`And ${String(failures.length - FAILURES_SHOWN)} more, in the Tests view.`}</li>
          )}
        </ul>
      )}
      {mayGoOn && !goingOn && (
        <button
          type="button"
          className="text-primary-700 dark:text-primary-300 w-fit cursor-pointer pl-5.5 font-medium underline-offset-2 hover:underline"
          onClick={handleGoOn}
        >
          {GO_ON_WORDS[holds]}
        </button>
      )}
      {mayGoOn && goingOn && (
        <div className="flex flex-col gap-1 pl-5.5">
          <label htmlFor={why} className="text-ui-fg font-medium">
            Why go on without the tests passing?
          </label>
          <input
            id={why}
            type="text"
            autoFocus
            maxLength={CHANGE_REASON_MAX}
            value={despite}
            placeholder="The kitchen is closed anyway, the fix comes tomorrow…"
            className="border-ui-line bg-ui-panel text-ui-fg focus:border-primary-500 rounded-md border px-2 py-1.5 text-sm outline-none"
            onChange={handleWhy}
          />
          <span className="text-ui-fg-subtle flex items-center justify-between gap-2 text-[11px]">
            Everyone sees it in Activity.
            <button
              type="button"
              className="text-primary-700 dark:text-primary-300 cursor-pointer font-medium underline-offset-2 hover:underline"
              onClick={handleWait}
            >
              {state === 'playing' ? 'Wait for the tests' : 'Do not go on'}
            </button>
          </span>
        </div>
      )}
    </div>
  );
};

export default TestsGate;
