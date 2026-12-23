import ArrowReverse from '@plitzi/plitzi-ui/icons/ArrowReverse';
import { useCallback, useMemo } from 'react';

import CategoryOption from '../../components/CategoryOption';
import CategorySection from '../../components/CategorySection';
import RowToggle from '../../components/RowToggle';

import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';

export type DisplayFlexDirectionProps = {
  value?: StyleValue;
  isReverse: boolean;
  onChange?: (type: StyleCategory, value: StyleValue) => void;
};

const keyValues: StyleCategory[] = ['flex-direction'];

const DisplayFlexDirection = ({ value = 'row', isReverse = false, onChange }: DisplayFlexDirectionProps) => {
  const handleChange = useCallback(
    (newValue: StyleValue | Record<StyleCategory, StyleValue> | boolean) =>
      onChange?.('flex-direction', newValue as StyleValue),
    [onChange]
  );

  const handleReverse = useCallback(() => {
    const current = value as string;
    onChange?.('flex-direction', isReverse ? current.replace('-reverse', '') : `${current}-reverse`);
  }, [isReverse, onChange, value]);

  const items = useMemo(
    () => [
      {
        value: isReverse ? 'row-reverse' : 'row',
        text: 'Row',
        active: value === 'row' || value === 'row-reverse'
      },
      {
        value: isReverse ? 'column-reverse' : 'column',
        text: 'Column',
        active: value === 'column' || value === 'column-reverse'
      }
    ],
    [value, isReverse]
  );

  return (
    <CategorySection label="Direction" keys={keyValues} room="two">
      <RowToggle icon={<ArrowReverse />} pressed={isReverse} title="Reverse direction" onClick={handleReverse}>
        <CategoryOption onChange={handleChange} type="iconGroup" items={items} />
      </RowToggle>
    </CategorySection>
  );
};

export default DisplayFlexDirection;
