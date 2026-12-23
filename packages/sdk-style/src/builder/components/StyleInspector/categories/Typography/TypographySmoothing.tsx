import { useCallback } from 'react';

import { smoothingKeys, smoothings } from './TypographyConstants';
import CategoryOption from '../../components/CategoryOption';

import type { StyleCategory, StyleObject, StyleValue } from '@plitzi/sdk-shared';

export type TypographySmoothingProps = {
  /** Safari's and Chromium's value, which names the pair. */
  value?: StyleValue;
  onChange?: (values: StyleObject) => void;
};

/**
 * How macOS draws a face: Safari and Chromium thicken light text on a dark ground unless told `antialiased`, and
 * Firefox there reads its own property. One choice writes both; Auto takes both away. Elsewhere neither does anything.
 */
const TypographySmoothing = ({ value, onChange }: TypographySmoothingProps) => {
  const handleChange = useCallback(
    (chosen: StyleValue | Record<StyleCategory, StyleValue> | boolean) => {
      const pair = typeof chosen === 'string' ? smoothings[chosen] : undefined;
      onChange?.(pair ?? { '-webkit-font-smoothing': undefined, '-moz-osx-font-smoothing': undefined });
    },
    [onChange]
  );

  return (
    <CategoryOption
      keys={smoothingKeys}
      label="Smoothing"
      title="Only macOS draws it"
      value={typeof value === 'string' && value in smoothings ? value : ''}
      onChange={handleChange}
      type="select"
    >
      <option value="">Auto</option>
      <option value="antialiased">Antialiased</option>
      <option value="subpixel-antialiased">Subpixel</option>
    </CategoryOption>
  );
};

export default TypographySmoothing;
