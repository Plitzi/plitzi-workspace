import { useCallback, useState } from 'react';

import CategoryOption from '../../components/CategoryOption';
import CategorySection from '../../components/CategorySection';
import RowToggle from '../../components/RowToggle';

import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';

const keyValues = [
  'border-top-left-radius',
  'border-top-right-radius',
  'border-bottom-left-radius',
  'border-bottom-right-radius'
] as StyleCategory[];

/** Where each corner is, as an arrow to it: the four read as the box they round. */
const corners = [
  { corner: 'border-top-left-radius', prefix: '↖', title: 'Top left' },
  { corner: 'border-top-right-radius', prefix: '↗', title: 'Top right' },
  { corner: 'border-bottom-left-radius', prefix: '↙', title: 'Bottom left' },
  { corner: 'border-bottom-right-radius', prefix: '↘', title: 'Bottom right' }
] as const;

const units = [
  { label: 'PX', value: 'px' },
  { label: '%', value: '%' }
];

export type BorderRadiusProps = {
  values: Record<StyleCategory, StyleValue | undefined>;
  onChange?: (value: StyleValue | Record<StyleCategory, StyleValue> | boolean) => void;
  onChangeSegment?: (type: StyleCategory) => (value: StyleValue | Record<StyleCategory, StyleValue> | boolean) => void;
};

const BorderRadius = ({ values, onChange, onChangeSegment }: BorderRadiusProps) => {
  const {
    'border-top-left-radius': borderTopLeft,
    'border-top-right-radius': borderTopRight,
    'border-bottom-left-radius': borderBottomLeft,
    'border-bottom-right-radius': borderBottomRight
  } = values;
  const [showCorners, setShowCorners] = useState(
    borderTopLeft !== borderTopRight || borderTopLeft !== borderBottomLeft || borderTopLeft !== borderBottomRight
  );

  let all: StyleValue | undefined = '0px';
  if (borderTopLeft === borderTopRight && borderTopLeft === borderBottomLeft && borderTopLeft === borderBottomRight) {
    all = borderTopLeft;
  }

  const handleToggleCorners = useCallback(() => setShowCorners(state => !state), []);

  return (
    <>
      <CategorySection label="Radius" keys={keyValues}>
        <div className="flex min-w-0 items-center gap-1.5">
          <CategoryOption value={all} units={units} onChange={onChange} type="metric" />
          <RowToggle
            icon="fa-solid fa-expand"
            pressed={showCorners}
            title={showCorners ? 'One radius for the four corners' : 'A radius for each corner'}
            onClick={handleToggleCorners}
          />
        </div>
      </CategorySection>
      {showCorners && (
        <CategorySection label="Corners" keys={keyValues}>
          {corners.map(({ corner, prefix, title }) => (
            <CategoryOption
              key={corner}
              prefix={prefix}
              title={title}
              value={values[corner]}
              onChange={onChangeSegment?.(corner)}
              type="metric"
              units={units}
            />
          ))}
        </CategorySection>
      )}
    </>
  );
};

export default BorderRadius;
