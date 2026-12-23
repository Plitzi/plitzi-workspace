import { use, useCallback } from 'react';

import SpacingNumber from './SpacingNumber';
import InspectorLabel from '../../components/InspectorLabel';
import StyleInspectorContext from '../../StyleInspectorContext';

import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';
import type { ReactNode } from 'react';

export type SpacingValues = Partial<
  Record<`${'margin' | 'padding'}-${'top' | 'bottom' | 'left' | 'right'}`, StyleValue>
>;

const sideName = (side: StyleCategory) => side.replace('-', ' ');

export type SpacingBoxProps = {
  property: 'margin' | 'padding';
  className: string;
  values?: SpacingValues;
  fragmentSelected?: StyleCategory;
  onSelectFragment?: (fragment?: StyleCategory) => void;
  /** What the ring goes around: the padding inside the margin, the link inside the padding. */
  children: ReactNode;
};

/** One ring of the box model: its four sides around what it holds, each picked to edit — and picked again, let go. */
const SpacingBox = ({ property, className, values, fragmentSelected, onSelectFragment, children }: SpacingBoxProps) => {
  const top: StyleCategory = `${property}-top`;
  const left: StyleCategory = `${property}-left`;
  const right: StyleCategory = `${property}-right`;
  const bottom: StyleCategory = `${property}-bottom`;

  const attributes = use(StyleInspectorContext).getValues();

  const handleClickSelect = useCallback(
    (side: StyleCategory) => () => onSelectFragment?.(side === fragmentSelected ? undefined : side),
    [fragmentSelected, onSelectFragment]
  );

  return (
    <div className={className}>
      <div className="flex items-center justify-center py-0.5">
        <InspectorLabel
          className="absolute top-0.5 left-1 text-[10px] tracking-tight @min-[13rem]:left-1.5 @min-[13rem]:text-[11px] @min-[13rem]:tracking-normal"
          keyValue={[top, left, right, bottom]}
        >
          {property === 'margin' ? 'Margin' : 'Padding'}
        </InspectorLabel>
        <SpacingNumber
          name={sideName(top)}
          value={values?.[top]}
          isDefault={attributes[top] === undefined}
          active={fragmentSelected === top}
          onClick={handleClickSelect(top)}
        />
      </div>
      <div className="flex items-center justify-center">
        <div className="flex items-center justify-center px-0.5 @min-[13rem]:px-1">
          <SpacingNumber
            name={sideName(left)}
            value={values?.[left]}
            isDefault={attributes[left] === undefined}
            active={fragmentSelected === left}
            onClick={handleClickSelect(left)}
          />
        </div>
        {children}
        <div className="flex items-center justify-center px-0.5 @min-[13rem]:px-1">
          <SpacingNumber
            name={sideName(right)}
            value={values?.[right]}
            isDefault={attributes[right] === undefined}
            active={fragmentSelected === right}
            onClick={handleClickSelect(right)}
          />
        </div>
      </div>
      <div className="flex items-center justify-center py-0.5">
        <SpacingNumber
          name={sideName(bottom)}
          value={values?.[bottom]}
          isDefault={attributes[bottom] === undefined}
          active={fragmentSelected === bottom}
          onClick={handleClickSelect(bottom)}
        />
      </div>
    </div>
  );
};

export default SpacingBox;
