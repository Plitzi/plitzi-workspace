import { useCallback } from 'react';

import CategoryOption from '../../components/CategoryOption';
import CategorySection from '../../components/CategorySection';

import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';

const POSITION_WORDS = ['center', 'top', 'right', 'bottom', 'left'];

export type SizePositionProps = {
  value?: StyleValue;
  onChange?: (type: StyleCategory) => (value: StyleValue | Record<StyleCategory, StyleValue> | boolean) => void;
};

const SizePosition = ({ value, onChange }: SizePositionProps) => {
  const valueParts = (value as string).split(' ');

  const handleChange = useCallback(
    (type: string) => (itemValue: StyleValue | Record<StyleCategory, StyleValue> | boolean) => {
      const valueAux = [...valueParts];
      if (type === 'left') {
        valueAux[0] = itemValue as string;
      } else if (type === 'top') {
        valueAux[1] = itemValue as string;
      }

      onChange?.('object-position')(valueAux.join(' '));
    },
    [onChange, valueParts]
  );

  return (
    <CategorySection label="Object position" keys={['object-position']}>
      <CategoryOption
        prefix="X"
        title="Across"
        value={valueParts[0]}
        onChange={handleChange('left')}
        type="metric"
        min={-Infinity}
        allowedWords={POSITION_WORDS}
      />
      <CategoryOption
        prefix="Y"
        title="Down"
        value={valueParts[1]}
        onChange={handleChange('top')}
        type="metric"
        min={-Infinity}
        allowedWords={POSITION_WORDS}
      />
    </CategorySection>
  );
};

export default SizePosition;
