import TextDirectionLtr from '@plitzi/plitzi-ui/icons/TextDirectionLtr';
import TextDirectionRtl from '@plitzi/plitzi-ui/icons/TextDirectionRtl';
import { useMemo } from 'react';

import CategoryAdvanced from '../../components/CategoryAdvanced';
import CategoryOption from '../../components/CategoryOption';

import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';

export type TypographyDirectionProps = {
  direction?: StyleValue;
  verticalAlign?: StyleValue;
  onChange?: (type: StyleCategory) => (value: StyleValue | Record<StyleCategory, StyleValue> | boolean) => void;
};

/** Which way the text runs, and where it sits on its line. */
const TypographyDirection = ({ direction, verticalAlign, onChange }: TypographyDirectionProps) => {
  const itemsDirection = useMemo(
    () => [
      {
        value: 'ltr',
        icon: <TextDirectionLtr />,
        description: 'Left to right',
        active: direction === 'ltr'
      },
      {
        value: 'rtl',
        icon: <TextDirectionRtl />,
        description: 'Right to left',
        active: direction === 'rtl'
      }
    ],
    [direction]
  );

  return (
    <>
      <CategoryOption
        keys={['direction']}
        label="Direction"
        onChange={onChange?.('direction')}
        type="iconGroup"
        items={itemsDirection}
      />
      <CategoryAdvanced>
        <CategoryOption
          keys={['vertical-align']}
          label="Vertical align"
          value={verticalAlign}
          onChange={onChange?.('vertical-align')}
          type="select"
        >
          <option value="baseline">Baseline</option>
          <option value="top">Top</option>
          <option value="middle">Middle</option>
          <option value="bottom">Bottom</option>
          <option value="text-top">Text Top</option>
          <option value="text-bottom">Text Bottom</option>
          <option value="sub">Sub</option>
          <option value="super">Super</option>
        </CategoryOption>
      </CategoryAdvanced>
    </>
  );
};

export default TypographyDirection;
