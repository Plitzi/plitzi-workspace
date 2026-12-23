import { memo, useCallback } from 'react';

import SizeContainer from './SizeContainer';
import SizeFit from './SizeFit';
import SizeOverflow from './SizeOverflow';
import SizePosition from './SizePosition';
import { SIZE_KEYS } from '../../categoryKeys';
import CategoryAdvanced from '../../components/CategoryAdvanced';
import CategoryContainer from '../../components/CategoryContainer';
import CategoryOption from '../../components/CategoryOption';
import CategorySection from '../../components/CategorySection';
import useInspectorValues from '../../hooks/useInspectorValues';
import usePropertyChange from '../../hooks/usePropertyChange';

import type { StyleCategory } from '@plitzi/sdk-shared';

const keyValueSize = ['width', 'height'] as StyleCategory[];
const keyValueSizeMin = ['min-width', 'min-height'] as StyleCategory[];
const keyValueSizeMax = ['max-width', 'max-height'] as StyleCategory[];

const SIZE_WORDS = ['auto', 'none', 'min-content', 'max-content', 'fit-content'];

export type SizeProps = {
  replaceTokens?: boolean;
  isCollapsed?: boolean;
  onCollapse?: (category: string, isCollapsed: boolean) => void;
};

const Size = ({ replaceTokens = false, isCollapsed = true, onCollapse }: SizeProps) => {
  const {
    width,
    height,
    'min-width': minWidth,
    'min-height': minHeight,
    'max-width': maxWidth,
    'max-height': maxHeight,
    'aspect-ratio': aspectRatio,
    'box-sizing': boxSizing,
    overflow,
    'object-position': objectPosition,
    'object-fit': objectFit,
    'container-type': containerType,
    'container-name': containerName
  } = useInspectorValues({ keys: SIZE_KEYS.dot, asValue: true, replaceTokens });

  const handleCollapse = useCallback((isCollapsed: boolean) => onCollapse?.('size', isCollapsed), [onCollapse]);

  const handleChange = usePropertyChange();

  return (
    <CategoryContainer
      title={SIZE_KEYS.title}
      dotKeys={SIZE_KEYS.dot}
      advancedKeys={SIZE_KEYS.advanced}
      isCollapsed={isCollapsed}
      onCollapse={handleCollapse}
    >
      <CategorySection label="Size" keys={keyValueSize}>
        <CategoryOption
          keys={['width']}
          prefix="W"
          title="Width"
          value={width}
          onChange={handleChange('width')}
          type="metric"
          allowedWords={SIZE_WORDS}
        />
        <CategoryOption
          keys={['height']}
          prefix="H"
          title="Height"
          value={height}
          onChange={handleChange('height')}
          type="metric"
          allowedWords={SIZE_WORDS}
        />
      </CategorySection>
      <CategorySection label="Min size" keys={keyValueSizeMin}>
        <CategoryOption
          keys={['min-width']}
          prefix="W"
          title="Width"
          value={minWidth}
          onChange={handleChange('min-width')}
          type="metric"
          allowedWords={SIZE_WORDS}
        />
        <CategoryOption
          keys={['min-height']}
          prefix="H"
          title="Height"
          value={minHeight}
          onChange={handleChange('min-height')}
          type="metric"
          allowedWords={SIZE_WORDS}
        />
      </CategorySection>
      <CategorySection label="Max size" keys={keyValueSizeMax}>
        <CategoryOption
          keys={['max-width']}
          prefix="W"
          title="Width"
          value={maxWidth}
          onChange={handleChange('max-width')}
          type="metric"
          allowedWords={SIZE_WORDS}
        />
        <CategoryOption
          keys={['max-height']}
          prefix="H"
          title="Height"
          value={maxHeight}
          onChange={handleChange('max-height')}
          type="metric"
          allowedWords={SIZE_WORDS}
        />
      </CategorySection>
      <SizeOverflow value={overflow} onChange={handleChange} />
      <CategoryAdvanced>
        <CategoryOption
          keys={['aspect-ratio']}
          label="Ratio"
          value={aspectRatio}
          onChange={handleChange('aspect-ratio')}
        />
        <CategoryOption
          keys={['box-sizing']}
          label="Box sizing"
          value={boxSizing}
          onChange={handleChange('box-sizing')}
          type="select"
        >
          <option value="border-box">Border box</option>
          <option value="content-box">Content box</option>
        </CategoryOption>
        <SizeFit value={objectFit} onChange={handleChange} />
        <SizePosition value={objectPosition} onChange={handleChange} />
        <SizeContainer containerType={containerType} containerName={containerName} onChange={handleChange} />
      </CategoryAdvanced>
    </CategoryContainer>
  );
};

export default memo(Size);
