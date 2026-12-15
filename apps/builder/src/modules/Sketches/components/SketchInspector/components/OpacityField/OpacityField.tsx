import { useCallback, useId } from 'react';

import { opacityPercentOf } from '../../../../helpers/lookFields';

import type { ChangeEvent } from 'react';

export type OpacityFieldProps = {
  /** 0 to 1; none, fully seen. */
  value: number | undefined;
  /** A percentage, 0 to 100. */
  onChange: (percent: number) => void;
  /** The slider let go: one step of undo. */
  onDone: () => void;
};

/** How much of it shows, as a percentage on a slider: 100% where nothing is set, which is how it is drawn. */
const OpacityField = ({ value, onChange, onDone }: OpacityFieldProps) => {
  const id = useId();
  const percent = opacityPercentOf(value);

  const handleChange = useCallback((e: ChangeEvent<HTMLInputElement>) => onChange(Number(e.target.value)), [onChange]);

  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-ui-fg-subtle text-[11px] leading-4">
          Opacity
        </label>
        <span className="text-ui-fg text-[11px] leading-4 tabular-nums">{`${String(percent)}%`}</span>
      </div>
      <input
        id={id}
        type="range"
        className="accent-primary-500 h-6 w-full cursor-pointer"
        min={0}
        max={100}
        step={5}
        value={percent}
        aria-valuetext={`${String(percent)}%`}
        onChange={handleChange}
        onPointerUp={onDone}
        onKeyUp={onDone}
      />
    </div>
  );
};

export default OpacityField;
