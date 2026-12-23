import CategoryGroup from '../../components/CategoryGroup';
import CategoryOption from '../../components/CategoryOption';

import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';

export type OthersScrollProps = {
  scrollBehavior?: StyleValue;
  overscrollBehavior?: StyleValue;
  scrollbarWidth?: StyleValue;
  scrollbarColor?: StyleValue;
  scrollSnapType?: StyleValue;
  scrollSnapAlign?: StyleValue;
  scrollSnapStop?: StyleValue;
  scrollPaddingTop?: StyleValue;
  scrollMarginTop?: StyleValue;
  onChange?: (category: StyleCategory) => (value: StyleValue | Record<StyleCategory, StyleValue> | boolean) => void;
};

/**
 * How a box scrolls, how its scrollbar looks — thin or hidden, and the thumb and track colours, in that order — and where
 * scrolling comes to rest. On the box that scrolls, the axis it snaps on; on each child, where it lines up — a row of
 * cards that stops on a card, a carousel that stops on a slide. And for a page with a fixed header, the room an anchor
 * lands with (`scroll-padding-top` on the page, `scroll-margin-top` on the section).
 */
const OthersScroll = ({
  scrollBehavior,
  overscrollBehavior,
  scrollbarWidth,
  scrollbarColor,
  scrollSnapType,
  scrollSnapAlign,
  scrollSnapStop,
  scrollPaddingTop,
  scrollMarginTop,
  onChange
}: OthersScrollProps) => (
  <CategoryGroup title="Scroll">
    <CategoryOption
      keys={['scroll-behavior']}
      label="Behavior"
      value={scrollBehavior}
      onChange={onChange?.('scroll-behavior')}
      type="select"
    >
      <option value="auto">Auto</option>
      <option value="smooth">Smooth</option>
    </CategoryOption>
    <CategoryOption
      keys={['overscroll-behavior']}
      label="Overscroll"
      value={overscrollBehavior}
      onChange={onChange?.('overscroll-behavior')}
      type="select"
    >
      <option value="auto">Auto</option>
      <option value="contain">Contain</option>
      <option value="none">None</option>
    </CategoryOption>
    <CategoryOption
      keys={['scrollbar-width']}
      label="Scrollbar"
      value={scrollbarWidth}
      onChange={onChange?.('scrollbar-width')}
      type="select"
    >
      <option value="auto">Auto</option>
      <option value="thin">Thin</option>
      <option value="none">Hidden</option>
    </CategoryOption>
    <CategoryOption
      keys={['scrollbar-color']}
      label="Thumb, track"
      value={scrollbarColor}
      onChange={onChange?.('scrollbar-color')}
      type="input"
    />
    <CategoryOption
      keys={['scroll-snap-type']}
      label="Scroll snap"
      value={scrollSnapType}
      onChange={onChange?.('scroll-snap-type')}
      type="select"
    >
      <option value="none">None</option>
      <option value="x mandatory">Across, always</option>
      <option value="x proximity">Across, when close</option>
      <option value="y mandatory">Down, always</option>
      <option value="y proximity">Down, when close</option>
    </CategoryOption>
    <CategoryOption
      keys={['scroll-snap-align']}
      label="Snap align"
      value={scrollSnapAlign}
      onChange={onChange?.('scroll-snap-align')}
      type="select"
    >
      <option value="none">None</option>
      <option value="start">Start</option>
      <option value="center">Center</option>
      <option value="end">End</option>
    </CategoryOption>
    <CategoryOption
      keys={['scroll-padding-top']}
      label="Snap padding"
      value={scrollPaddingTop}
      onChange={onChange?.('scroll-padding-top')}
      type="input"
    />
    <CategoryOption
      keys={['scroll-margin-top']}
      label="Snap margin"
      value={scrollMarginTop}
      onChange={onChange?.('scroll-margin-top')}
      type="input"
    />
    <CategoryOption
      keys={['scroll-snap-stop']}
      label="Snap stop"
      value={scrollSnapStop}
      onChange={onChange?.('scroll-snap-stop')}
      type="select"
    >
      <option value="normal">Normal</option>
      <option value="always">Always</option>
    </CategoryOption>
  </CategoryGroup>
);

export default OthersScroll;
