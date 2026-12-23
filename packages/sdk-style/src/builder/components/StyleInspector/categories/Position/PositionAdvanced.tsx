import CategoryOption from '../../components/CategoryOption';
import CategorySection from '../../components/CategorySection';

import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';

export type PositionAdvancedProps = {
  value?: Record<StyleCategory, StyleValue | undefined>;
  onChange?: (category: StyleCategory) => (value: StyleValue | Record<StyleCategory, StyleValue> | boolean) => void;
};

const units = [
  { label: 'PX', value: 'px' },
  { label: '%', value: '%' }
];

const allowedWords = ['auto'];

const sides = [
  { side: 'top', prefix: 'T', title: 'Top' },
  { side: 'bottom', prefix: 'B', title: 'Bottom' },
  { side: 'left', prefix: 'L', title: 'Left' },
  { side: 'right', prefix: 'R', title: 'Right' }
] as const;

const sideKeys: Record<(typeof sides)[number]['side'], StyleCategory[]> = {
  top: ['top'],
  right: ['right'],
  bottom: ['bottom'],
  left: ['left']
};

const allSides: StyleCategory[] = sides.map(({ side }) => side);

/** How far the element is from each side of what it is placed in. */
const PositionAdvanced = ({ value, onChange }: PositionAdvancedProps) => (
  <CategorySection label="Offsets" keys={allSides} room="sides">
    {sides.map(({ side, prefix, title }) => (
      <CategoryOption
        key={side}
        keys={sideKeys[side]}
        prefix={prefix}
        title={title}
        value={value?.[side]}
        onChange={onChange?.(side)}
        type="metric"
        units={units}
        allowedWords={allowedWords}
        min={-Infinity}
      />
    ))}
  </CategorySection>
);

export default PositionAdvanced;
