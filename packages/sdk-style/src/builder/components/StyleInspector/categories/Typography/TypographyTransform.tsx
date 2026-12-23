import TextDirectionLtr from '@plitzi/plitzi-ui/icons/TextDirectionLtr';
import TextDirectionRtl from '@plitzi/plitzi-ui/icons/TextDirectionRtl';
import XMark from '@plitzi/plitzi-ui/icons/XMark';
import { useMemo } from 'react';

import CategoryOption from '../../components/CategoryOption';

import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';

export type TypographyTransformProps = {
  textTransform?: StyleValue;
  direction?: StyleValue;
  onChange?: (category: StyleCategory) => (value: StyleValue | Record<StyleCategory, StyleValue> | boolean) => void;
};

const TypographyTransform = ({ textTransform, direction, onChange }: TypographyTransformProps) => {
  const itemsTransform = useMemo(
    () => [
      {
        value: 'none',
        icon: <XMark />,
        description: 'None',
        active: textTransform === 'none'
      },
      {
        value: 'uppercase',
        text: 'AA',
        description: 'All caps',
        active: textTransform === 'uppercase'
      },
      {
        value: 'capitalize',
        text: 'Aa',
        description: 'Capitalise every word',
        active: textTransform === 'capitalize'
      },
      {
        value: 'lowercase',
        text: 'aa',
        description: 'Lower case',
        active: textTransform === 'lowercase'
      }
    ],
    [textTransform]
  );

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
        keys={['text-transform']}
        label="Case"
        onChange={onChange?.('text-transform')}
        type="iconGroup"
        items={itemsTransform}
      />
      <CategoryOption
        keys={['direction']}
        label="Direction"
        onChange={onChange?.('direction')}
        type="iconGroup"
        items={itemsDirection}
      />
    </>
  );
};

export default TypographyTransform;
