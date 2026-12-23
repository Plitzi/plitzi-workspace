import PositionAbsolute from '@plitzi/plitzi-ui/icons/PositionAbsolute';
import PositionFixed from '@plitzi/plitzi-ui/icons/PositionFixed';
import PositionRelative from '@plitzi/plitzi-ui/icons/PositionRelative';
import XMark from '@plitzi/plitzi-ui/icons/XMark';
import { memo, useCallback, use, useMemo } from 'react';

import PositionAdvanced from './PositionAdvanced';
import PositionAdvancedButtons from './PositionAdvancedButtons';
import PositionClear from './PositionClear';
import PositionFloat from './PositionFloat';
import { POSITION_KEYS } from '../../categoryKeys';
import CategoryAdvanced from '../../components/CategoryAdvanced';
import CategoryContainer from '../../components/CategoryContainer';
import CategoryOption from '../../components/CategoryOption';
import CategorySection from '../../components/CategorySection';
import useInspectorValues from '../../hooks/useInspectorValues';
import InspectorSearchContext from '../../InspectorSearchContext';
import StyleInspectorContext from '../../StyleInspectorContext';

import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';

const keyValue = ['position', 'top', 'bottom', 'left', 'right'] as StyleCategory[];

export type PositionProps = {
  replaceTokens?: boolean;
  isCollapsed?: boolean;
  onCollapse?: (category: string, isCollapsed: boolean) => void;
};

const Position = ({ replaceTokens = false, isCollapsed = true, onCollapse }: PositionProps) => {
  const { setValue } = use(StyleInspectorContext);
  const {
    position,
    top,
    bottom,
    left,
    right,
    float,
    clear,
    'z-index': zIndex
  } = useInspectorValues({ keys: POSITION_KEYS.dot, asValue: true, replaceTokens });
  // The offsets move nothing while the element is where the page puts it: they are asked for once it is placed, and still
  // shown where one is written, or to who looks for them.
  const query = use(InspectorSearchContext);
  const placed = position !== 'static' || !!query || [top, bottom, left, right].some(side => !!side && side !== 'auto');
  const advancedbuttons = useMemo(
    () => ({ top, bottom, left, right }) as Record<StyleCategory, StyleValue>,
    [top, bottom, left, right]
  );

  const handleCollapse = useCallback((isCollapsed: boolean) => onCollapse?.('position', isCollapsed), [onCollapse]);

  const handleChange = useCallback(
    (category: StyleCategory | 'position-path') =>
      (itemValue: StyleValue | Record<StyleCategory, StyleValue> | boolean) => {
        if (category === 'position-path') {
          setValue(undefined, itemValue as Record<StyleCategory, StyleValue>);
        } else {
          setValue(category, itemValue as StyleValue);
        }
      },
    [setValue]
  );

  const items = useMemo(
    () => [
      {
        value: 'static',
        icon: <XMark />,
        description: 'Static',
        active: position === 'static'
      },
      {
        value: 'relative',
        icon: <PositionRelative />,
        description: 'Relative',
        active: position === 'relative'
      },
      {
        value: 'absolute',
        icon: <PositionAbsolute />,
        description: 'Absolute',
        active: position === 'absolute'
      },
      {
        value: 'fixed',
        icon: <PositionFixed />,
        description: 'Fixed',
        active: position === 'fixed'
      },
      {
        value: 'sticky',
        icon: 'fa-solid fa-thumbtack',
        description: 'Sticky',
        active: position === 'sticky'
      }
    ],
    [position]
  );

  return (
    <CategoryContainer
      title={POSITION_KEYS.title}
      dotKeys={POSITION_KEYS.dot}
      advancedKeys={POSITION_KEYS.advanced}
      isCollapsed={isCollapsed}
      onCollapse={handleCollapse}
    >
      <CategorySection keys={keyValue} label="Position">
        <CategoryOption onChange={handleChange('position')} type="iconGroup" items={items} />
      </CategorySection>
      <CategorySection keys={['z-index']} label="Z-index">
        <CategoryOption onChange={handleChange('z-index')} type="input" value={zIndex} />
      </CategorySection>
      {(position === 'fixed' || position === 'absolute') && (
        <PositionAdvancedButtons value={advancedbuttons} onChange={handleChange('position-path')} />
      )}
      {placed && <PositionAdvanced value={advancedbuttons} onChange={handleChange} />}
      <CategoryAdvanced>
        <PositionFloat value={float} onChange={handleChange('float')} />
        <PositionClear value={clear} onChange={handleChange('clear')} />
      </CategoryAdvanced>
    </CategoryContainer>
  );
};

export default memo(Position);
