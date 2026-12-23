import { memo, useCallback } from 'react';

import OthersForm from './OthersForm';
import OthersInteraction from './OthersInteraction';
import OthersOutline from './OthersOutline';
import OthersScroll from './OthersScroll';
import OthersSvg from './OthersSvg';
import OthersTable from './OthersTable';
import { OTHERS_KEYS } from '../../categoryKeys';
import CategoryAdvanced from '../../components/CategoryAdvanced';
import CategoryContainer from '../../components/CategoryContainer';
import { WHOLE_ROW } from '../../components/CategoryRows';
import useInspectorValues from '../../hooks/useInspectorValues';
import usePropertyChange from '../../hooks/usePropertyChange';

export type OthersProps = {
  replaceTokens?: boolean;
  isCollapsed?: boolean;
  onCollapse?: (category: string, isCollapsed: boolean) => void;
};

const Others = ({ replaceTokens = false, isCollapsed = true, onCollapse }: OthersProps) => {
  const {
    'pointer-events': pointerEvents,
    'user-select': userSelect,
    'touch-action': touchAction,
    resize,
    appearance,
    'scroll-behavior': scrollBehavior,
    'overscroll-behavior': overscrollBehavior,
    'scroll-snap-type': scrollSnapType,
    'scroll-snap-align': scrollSnapAlign,
    'scroll-snap-stop': scrollSnapStop,
    'scroll-padding-top': scrollPaddingTop,
    'scroll-margin-top': scrollMarginTop,
    'accent-color': accentColor,
    'caret-color': caretColor,
    'color-scheme': colorScheme,
    'scrollbar-width': scrollbarWidth,
    'scrollbar-color': scrollbarColor,
    'outline-width': outlineWidth,
    'outline-style': outlineStyle,
    'outline-color': outlineColor,
    'outline-offset': outlineOffset,
    'border-collapse': borderCollapse,
    'border-spacing': borderSpacing,
    'table-layout': tableLayout,
    fill,
    stroke,
    'stroke-width': strokeWidth
  } = useInspectorValues({ keys: OTHERS_KEYS.dot, asValue: true, replaceTokens });

  const handleCollapse = useCallback((isCollapsed: boolean) => onCollapse?.('others', isCollapsed), [onCollapse]);

  const handleChange = usePropertyChange();

  return (
    <CategoryContainer
      title={OTHERS_KEYS.title}
      dotKeys={OTHERS_KEYS.dot}
      advancedKeys={OTHERS_KEYS.advanced}
      isCollapsed={isCollapsed}
      onCollapse={handleCollapse}
    >
      <div className={`${WHOLE_ROW} flex flex-col gap-4`}>
        <OthersInteraction
          pointerEvents={pointerEvents}
          userSelect={userSelect}
          touchAction={touchAction}
          resize={resize}
          onChange={handleChange}
        />
        <OthersOutline
          outlineWidth={outlineWidth}
          outlineStyle={outlineStyle}
          outlineColor={outlineColor}
          outlineOffset={outlineOffset}
          onChange={handleChange}
        />
        <CategoryAdvanced>
          <OthersScroll
            scrollBehavior={scrollBehavior}
            overscrollBehavior={overscrollBehavior}
            scrollbarWidth={scrollbarWidth}
            scrollbarColor={scrollbarColor}
            scrollSnapType={scrollSnapType}
            scrollSnapAlign={scrollSnapAlign}
            scrollSnapStop={scrollSnapStop}
            scrollPaddingTop={scrollPaddingTop}
            scrollMarginTop={scrollMarginTop}
            onChange={handleChange}
          />
          <OthersForm
            appearance={appearance}
            accentColor={accentColor}
            caretColor={caretColor}
            colorScheme={colorScheme}
            onChange={handleChange}
          />
          <OthersTable
            borderCollapse={borderCollapse}
            borderSpacing={borderSpacing}
            tableLayout={tableLayout}
            onChange={handleChange}
          />
          <OthersSvg fill={fill} stroke={stroke} strokeWidth={strokeWidth} onChange={handleChange} />
        </CategoryAdvanced>
      </div>
    </CategoryContainer>
  );
};

export default memo(Others);
