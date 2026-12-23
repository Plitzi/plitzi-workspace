import MetricInput from '@plitzi/plitzi-ui/MetricInput';
import { useCallback } from 'react';

import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';

export type OptionMetricInputProps = {
  className?: string;
  /** What it is called for a reader. */
  name?: string;
  value?: StyleValue;
  /** A letter inside the input that says which of its row's it is: W and H. */
  prefix?: string;
  min?: number;
  max?: number;
  step?: number;
  units?: { label: string; value: string }[];
  allowedWords?: string[];
  allowVariables?: boolean;
  /** Read-only: the value shown is a token's ("Token values"), not the element's. */
  disabled?: boolean;
  title?: string;
  onChange?: (value: StyleValue | Record<StyleCategory, StyleValue>) => void;
};

const OptionMetricInput = ({
  value,
  className,
  prefix,
  min,
  max,
  step,
  units = [
    { label: 'PX', value: 'px' },
    { label: 'VW', value: 'vw' },
    { label: 'VH', value: 'vh' },
    { label: '%', value: '%' },
    { label: 'EM', value: 'em' },
    { label: 'REM', value: 'rem' },
    { label: 'DVH', value: 'dvh' },
    { label: 'DVW', value: 'dvw' },
    { label: 'LVH', value: 'lvh' },
    { label: 'LVW', value: 'lvw' }
  ],
  allowedWords = ['auto', 'none'],
  allowVariables = true,
  disabled,
  title,
  name,
  onChange
}: OptionMetricInputProps) => {
  const handleChange = useCallback((value: StyleValue) => onChange?.(value), [onChange]);

  return (
    <div className="w-full min-w-0" title={title}>
      <MetricInput
        size="xs"
        aria-label={name}
        prefix={prefix}
        value={value === undefined ? undefined : String(value)}
        min={min}
        max={max}
        step={step}
        units={units}
        allowedWords={allowedWords}
        allowVariables={allowVariables}
        disabled={disabled}
        onChange={handleChange}
        className={{ root: 'w-full min-w-0', inputContainer: 'text-ui-fg-subtle', input: className }}
      />
    </div>
  );
};

export default OptionMetricInput;
