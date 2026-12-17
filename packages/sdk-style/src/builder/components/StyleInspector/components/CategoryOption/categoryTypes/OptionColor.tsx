import ColorPicker from '@plitzi/plitzi-ui/ColorPicker';

import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';

export type OptionColorProps = {
  className?: string;
  value?: StyleValue;
  /** Read-only: the value shown is a token's ("Token values"), not the element's. */
  disabled?: boolean;
  title?: string;
  onChange?: (value: StyleValue | Record<StyleCategory, StyleValue>) => void;
};

const allowedWords = ['inherit'];

const OptionColor = ({ className, value, disabled, title, onChange }: OptionColorProps) => {
  return (
    <ColorPicker
      size="xs"
      className={{ root: 'w-full min-w-0', input: className }}
      value={value as string}
      onChange={onChange}
      allowVariables
      allowedWords={allowedWords}
      disabled={disabled}
      title={title}
    />
  );
};

export default OptionColor;
