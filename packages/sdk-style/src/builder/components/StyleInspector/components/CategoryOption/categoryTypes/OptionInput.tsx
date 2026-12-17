import Input from '@plitzi/plitzi-ui/Input';

import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';

export type OptionInputProps = {
  className?: string;
  value?: StyleValue;
  /** Read-only: the value shown is a token's ("Token values"), not the element's. */
  disabled?: boolean;
  title?: string;
  onChange?: (value: StyleValue | Record<StyleCategory, StyleValue>) => void;
};

const OptionInput = ({ value, className, disabled, title, onChange }: OptionInputProps) => {
  return (
    <Input
      size="xs"
      value={value}
      disabled={disabled}
      title={title}
      onChange={onChange}
      className={{ root: 'w-full min-w-0', input: className }}
    />
  );
};

export default OptionInput;
