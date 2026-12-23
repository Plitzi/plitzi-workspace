import ArrowReverse from '@plitzi/plitzi-ui/icons/ArrowReverse';
import { useCallback, useMemo } from 'react';

import CategoryOption from '../../components/CategoryOption';
import CategorySection from '../../components/CategorySection';
import RowToggle from '../../components/RowToggle';

import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';

const keyValues: StyleCategory[] = ['flex-wrap'];

export type DisplayFlexProps = {
  value?: StyleValue;
  isReverse: boolean;
  onChange?: (type: StyleCategory, value: StyleValue) => void;
};

const DisplayFlex = ({ value, isReverse = false, onChange }: DisplayFlexProps) => {
  const handleChange = useCallback(
    (newValue: StyleValue | Record<StyleCategory, StyleValue> | boolean) =>
      onChange?.('flex-wrap', newValue as StyleValue),
    [onChange]
  );

  const handleReverse = useCallback(() => {
    const current = value as string;
    onChange?.('flex-wrap', isReverse ? current.replace('-reverse', '') : `${current}-reverse`);
  }, [isReverse, onChange, value]);

  const items = useMemo(
    () => [
      {
        value: isReverse ? 'nowrap-reverse' : 'nowrap',
        text: 'No wrap',
        active: value === 'nowrap' || value === 'nowrap-reverse'
      },
      {
        value: isReverse ? 'wrap-reverse' : 'wrap',
        text: 'Wrap',
        active: value === 'wrap' || value === 'wrap-reverse'
      }
    ],
    [value, isReverse]
  );

  return (
    <CategorySection label="Wrap" keys={keyValues} room="two">
      <RowToggle icon={<ArrowReverse />} pressed={isReverse} title="Reverse wrap" onClick={handleReverse}>
        <CategoryOption onChange={handleChange} type="iconGroup" items={items} />
      </RowToggle>
    </CategorySection>
  );
};

export default DisplayFlex;
