import clsx from 'clsx';
import { useCallback } from 'react';

import { LAST_PACE_POSITION, paceAt, paceLabel, paceSays, positionOf } from './helpers';

import type { ReplayPace } from '@pmodules/Collaboration/helpers/agentReplay';
import type { ChangeEvent } from 'react';

export type AgentPaceProps = {
  id: string;
  pace: ReplayPace;
  /** Its changes are not played: no pace to choose. */
  disabled: boolean;
  onChange: (pace: ReplayPace) => void;
};

/** How quickly an agent's change is watched arriving: from `auto`, paced by the size of the change, to slower. */
const AgentPace = ({ id, pace, disabled, onChange }: AgentPaceProps) => {
  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => onChange(paceAt(Number(event.target.value))),
    [onChange]
  );

  return (
    <div
      className={clsx('border-ui-line flex flex-col gap-1.5 rounded-lg border px-3 py-2.5', { 'opacity-50': disabled })}
    >
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-ui-fg text-xs font-semibold">
          Build speed
        </label>
        <span className="text-ui-fg text-xs font-semibold tabular-nums">{paceLabel(pace)}</span>
      </div>
      <input
        id={id}
        type="range"
        className="accent-primary-500 w-full cursor-pointer disabled:cursor-not-allowed"
        min={0}
        max={LAST_PACE_POSITION}
        step={1}
        value={positionOf(pace)}
        aria-valuetext={paceLabel(pace)}
        disabled={disabled}
        onChange={handleChange}
      />
      <div className="text-ui-fg-subtle flex justify-between text-[11px]">
        <span>Auto</span>
        <span>Slower</span>
      </div>
      <span className="text-ui-fg-subtle text-[11px] leading-snug">{paceSays(pace)}</span>
    </div>
  );
};

export default AgentPace;
