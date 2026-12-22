import clsx from 'clsx';
import { useCallback, useEffect, useState } from 'react';

import { TIME_LIMIT, timeLabel } from '../../../../helpers';

import type { ChangeEvent } from 'react';

export type TimeLimitProps = {
  /** The CPU the task runs with now. */
  ms: number;
  /** Whether the task asked for it, or gets the default. */
  asked: boolean;
  /** Why it cannot be changed from here right now — the code is still being read, say — or nothing. */
  disabledReason?: string;
  /** A new limit, or `undefined` to take it out and run with the default. Written into the task's code. */
  onChange: (cpuMs: number | undefined) => void;
};

/**
 * How much CPU one run of the task may use before it is stopped: a slider and the usual values, written into the task
 * as `limits: { cpuMs }` — the code stays the one place it is said, and the panel follows it when it is typed there.
 */
const TimeLimit = ({ ms, asked, disabledReason = '', onChange }: TimeLimitProps) => {
  // The value under the thumb while it is dragged, and the one written until the code reads it back.
  const [held, setHeld] = useState<number | undefined>(undefined);
  const shown = held ?? ms;
  const beyond = shown > TIME_LIMIT.max;

  useEffect(() => {
    setHeld(undefined);
  }, [ms, asked]);

  const handleSlide = useCallback((e: ChangeEvent<HTMLInputElement>) => setHeld(Number(e.target.value)), []);

  const handleCommit = useCallback(() => {
    if (held !== undefined && held !== ms) {
      onChange(held);
    }
  }, [held, ms, onChange]);

  const handlePreset = useCallback(
    (preset: number) => () => {
      setHeld(preset);
      onChange(preset);
    },
    [onChange]
  );

  const handleDefault = useCallback(() => onChange(undefined), [onChange]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-ui-fg-subtle text-xs">
          <span className="text-ui-fg text-sm font-semibold tabular-nums">{timeLabel(shown)}</span>
          {asked ? ' of CPU per run' : ' of CPU per run · default'}
        </span>
        {asked && !disabledReason && (
          <button
            type="button"
            className="text-ui-fg-subtle hover:text-ui-fg shrink-0 text-xs underline-offset-2 hover:underline"
            onClick={handleDefault}
          >
            Use default
          </button>
        )}
      </div>
      <div className="grid grid-cols-4 gap-2">
        {TIME_LIMIT.presets.map(preset => (
          <button
            key={preset}
            type="button"
            disabled={Boolean(disabledReason)}
            aria-pressed={shown === preset}
            className={clsx(
              'h-8 rounded-lg text-xs font-medium tabular-nums ring-1 transition-colors disabled:cursor-not-allowed disabled:opacity-50',
              {
                'bg-primary-500 ring-primary-500 text-white shadow-xs': shown === preset,
                'bg-ui-panel text-ui-fg ring-ui-line hover:bg-ui-hover hover:ring-ui-line-strong': shown !== preset
              }
            )}
            onClick={handlePreset(preset)}
          >
            {timeLabel(preset)}
          </button>
        ))}
      </div>
      <input
        type="range"
        aria-label="CPU per run"
        className="accent-primary-500 w-full cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
        min={TIME_LIMIT.min}
        max={TIME_LIMIT.max}
        step={TIME_LIMIT.step}
        value={Math.min(shown, TIME_LIMIT.max)}
        disabled={Boolean(disabledReason)}
        onChange={handleSlide}
        onPointerUp={handleCommit}
        onKeyUp={handleCommit}
        onBlur={handleCommit}
      />
      {disabledReason && <span className="text-xs text-amber-700 dark:text-amber-400">{disabledReason}</span>}
      {!disabledReason && beyond && (
        <span className="text-ui-fg-subtle text-xs">Set in the code, above the maximum of the slider.</span>
      )}
      {!disabledReason && !beyond && (
        <span className="text-ui-fg-subtle text-xs leading-relaxed">
          A run that uses more is stopped. Only the time your code spends computing counts, not the time it waits for a
          request.
        </span>
      )}
    </div>
  );
};

export default TimeLimit;
