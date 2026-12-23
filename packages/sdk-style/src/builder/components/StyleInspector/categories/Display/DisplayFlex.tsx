import ArrowReverse from '@plitzi/plitzi-ui/icons/ArrowReverse';
import { useCallback, useMemo } from 'react';

import CategoryOption from '../../components/CategoryOption';
import CategorySection from '../../components/CategorySection';

import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';

const keyValues: StyleCategory[] = ['flex-wrap'];

export type DisplayFlexProps = {
  value?: StyleValue;
  isReverse: boolean;
  onChange?: (type: StyleCategory, value: StyleValue) => void;
};

const DisplayFlex = ({ value, isReverse = false, onChange }: DisplayFlexProps) => {
  const handleChange = useCallback(
    (newValue: StyleValue | Record<StyleCategory, StyleValue> | boolean) => {
      if (typeof newValue === 'boolean') {
        if (newValue) {
          onChange?.('flex-wrap', `${value as string}-reverse`);
        } else {
          onChange?.('flex-wrap', (value as string).replace('-reverse', ''));
        }
      } else {
        onChange?.('flex-wrap', newValue as StyleValue);
      }
    },
    [onChange, value]
  );

  const items = useMemo(
    () => [
      {
        value: isReverse ? 'nowrap-reverse' : 'nowrap',
        text: "Don't wrap",
        description: '',
        active: value === 'nowrap' || value === 'nowrap-reverse'
      },
      {
        value: isReverse ? 'wrap-reverse' : 'wrap',
        text: 'Wrap',
        description: '',
        active: value === 'wrap' || value === 'wrap-reverse'
      },
      {
        value: !isReverse,
        icon: <ArrowReverse />,
        description: 'Reverse wrap',
        active: isReverse
      }
    ],
    [value, isReverse]
  );

  return (
    <CategorySection label="Wrap" keys={keyValues}>
      <CategoryOption onChange={handleChange} type="iconGroup" items={items} />
    </CategorySection>
  );
};

export default DisplayFlex;
