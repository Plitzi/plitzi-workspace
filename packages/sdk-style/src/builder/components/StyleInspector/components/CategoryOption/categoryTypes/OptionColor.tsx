import ColorPicker from '@plitzi/plitzi-ui/ColorPicker';
import { use, useMemo } from 'react';

import { resolveTokens, tokenIn } from '../../../cssValues';
import StyleInspectorContext from '../../../StyleInspectorContext';

import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';

export type OptionColorProps = {
  className?: string;
  /** What it is called for a reader. */
  name?: string;
  value?: StyleValue;
  /** Read-only: the value shown is a token's ("Token values"), not the element's. */
  disabled?: boolean;
  title?: string;
  onChange?: (value: StyleValue | Record<StyleCategory, StyleValue>) => void;
};

/** What a colour property takes besides a colour. */
const allowedWords = ['inherit', 'auto', 'none'];

const OptionColor = ({ className, value, disabled, title, name, onChange }: OptionColorProps) => {
  const { tokens, variables, swatches } = use(StyleInspectorContext);
  // A token — `var(--cta)`, `{{accent}}` — is no colour the picker reads: its swatch shows what the token holds.
  const displayColor = useMemo(
    () => (typeof value === 'string' && tokenIn(value) ? resolveTokens(value, { tokens, variables }) : undefined),
    [value, tokens, variables]
  );

  return (
    <ColorPicker
      size="xs"
      className={{ root: 'w-full min-w-0', input: className }}
      value={value as string}
      onChange={onChange}
      allowVariables
      allowedWords={allowedWords}
      disabled={disabled}
      displayColor={displayColor}
      swatches={swatches}
      title={title}
      aria-label={name}
    />
  );
};

export default OptionColor;
