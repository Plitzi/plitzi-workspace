import { memo, useCallback, use } from 'react';

import { primaryFamily } from '@plitzi/sdk-shared/style';

import TypographyAlign from './TypographyAlign';
import TypographyBreaking from './TypographyBreaking';
import TypographyClamp from './TypographyClamp';
import { weights } from './TypographyConstants';
import TypographyFigures from './TypographyFigures';
import TypographyFont from './TypographyFont';
import TypographySmoothing from './TypographySmoothing';
import TypographyStyle from './TypographyStyle';
import TypographyTextShadow from './TypographyTextShadow';
import TypographyTransform from './TypographyTransform';
import useSpaceFonts from '../../../../hooks/useSpaceFonts';
import { TYPOGRAPHY_KEYS } from '../../categoryKeys';
import CategoryAdvanced from '../../components/CategoryAdvanced';
import CategoryContainer from '../../components/CategoryContainer';
import CategoryOption from '../../components/CategoryOption';
import CategorySection from '../../components/CategorySection';
import useInspectorValues from '../../hooks/useInspectorValues';
import usePropertyChange from '../../hooks/usePropertyChange';
import StyleInspectorContext from '../../StyleInspectorContext';

import type { StyleCategory, StyleObject } from '@plitzi/sdk-shared';

const keyValueLetter = ['letter-spacing', 'word-spacing', 'text-indent'] as StyleCategory[];

export type TypographyProps = {
  replaceTokens?: boolean;
  isCollapsed?: boolean;
  onCollapse?: (category: string, isCollapsed: boolean) => void;
};

const Typography = ({ replaceTokens = false, isCollapsed = true, onCollapse }: TypographyProps) => {
  const fonts = useSpaceFonts();
  const { setValue } = use(StyleInspectorContext);
  const {
    'font-family': fontFamily,
    'font-weight': fontWeight,
    'font-size': fontSize,
    'font-style': fontStyle,
    'text-align': textAlign,
    'text-decoration': textDecoration,
    'text-decoration-thickness': textDecorationThickness,
    'text-underline-offset': textUnderlineOffset,
    'text-indent': textIndent,
    'text-transform': textTransform,
    'text-shadow': textShadow,
    'white-space': whiteSpace,
    'text-wrap': textWrap,
    'word-break': wordBreak,
    'overflow-wrap': overflowWrap,
    hyphens,
    'vertical-align': verticalAlign,
    'text-overflow': textOverflow,
    'line-clamp': lineClamp,
    'line-height': lineHeight,
    color,
    'letter-spacing': letterSpacing,
    'word-spacing': wordSpacing,
    direction,
    'font-variant-numeric': fontVariantNumeric,
    'font-feature-settings': fontFeatureSettings,
    '-webkit-text-fill-color': textFillColor,
    '-webkit-font-smoothing': fontSmoothing
  } = useInspectorValues({ keys: TYPOGRAPHY_KEYS.dot, asValue: true, replaceTokens });

  const handleCollapse = useCallback((isCollapsed: boolean) => onCollapse?.('typography', isCollapsed), [onCollapse]);

  /** What the family in the declaration actually is, so the weight select can offer only the weights it has. A
   *  family the space does not declare selects nothing, and every weight below reads as unavailable — which is
   *  true: nothing is loading it. */
  const fontSelected = fonts.find(
    font => font.family === primaryFamily(typeof fontFamily === 'string' ? fontFamily : '')
  );

  const handleChange = usePropertyChange();

  // What writes several properties at once: a line clamp's display and box, a smoothing's pair.
  const handleChangeMany = useCallback((values: StyleObject) => setValue(undefined, values), [setValue]);

  return (
    <CategoryContainer
      title={TYPOGRAPHY_KEYS.title}
      dotKeys={TYPOGRAPHY_KEYS.dot}
      advancedKeys={TYPOGRAPHY_KEYS.advanced}
      isCollapsed={isCollapsed}
      onCollapse={handleCollapse}
    >
      <TypographyAlign partialValue={textAlign} onChange={handleChange('text-align')} />
      <TypographyFont partialValue={fontFamily} onChange={handleChange('font-family')} />
      <CategorySection label="">
        <CategoryOption
          keys={['font-weight']}
          label="Weight"
          value={fontWeight}
          onChange={handleChange('font-weight')}
          type="select"
        >
          {Object.keys(weights).map(weight => (
            <option key={weight} value={weight} disabled={!fontSelected?.weights.includes(Number(weight))}>
              {weights[Number(weight)]}
            </option>
          ))}
        </CategoryOption>
        <CategoryOption keys={['color']} label="Color" type="color" value={color} onChange={handleChange('color')} />
      </CategorySection>
      <CategorySection label="">
        <CategoryOption
          keys={['font-size']}
          label="Size"
          value={fontSize}
          onChange={handleChange('font-size')}
          type="metric"
        />
        <CategoryOption
          keys={['line-height']}
          label="Line Height"
          value={lineHeight}
          onChange={handleChange('line-height')}
          type="metric"
        />
      </CategorySection>
      <TypographyStyle
        fontStyle={fontStyle}
        textDecoration={textDecoration}
        textDecorationThickness={textDecorationThickness}
        textUnderlineOffset={textUnderlineOffset}
        onChange={handleChange}
      />
      <CategorySection label="Spacing" keys={keyValueLetter}>
        <CategoryOption
          keys={['letter-spacing']}
          label="Letter"
          value={letterSpacing}
          onChange={handleChange('letter-spacing')}
          type="metric"
        />
        <CategoryOption
          keys={['word-spacing']}
          label="Word"
          value={wordSpacing}
          onChange={handleChange('word-spacing')}
          type="metric"
        />
        <CategoryOption
          keys={['text-indent']}
          label="Indent"
          value={textIndent}
          onChange={handleChange('text-indent')}
          type="metric"
        />
      </CategorySection>
      <TypographyTransform textTransform={textTransform} direction={direction} onChange={handleChange} />
      <TypographyBreaking
        whiteSpace={whiteSpace}
        textWrap={textWrap}
        wordBreak={wordBreak}
        overflowWrap={overflowWrap}
        hyphens={hyphens}
        verticalAlign={verticalAlign}
        onChange={handleChange}
      />
      <CategorySection label="">
        <CategoryOption
          keys={['text-overflow']}
          label="Overflow"
          value={textOverflow}
          onChange={handleChange('text-overflow')}
          type="select"
        >
          <option value="clip">Clip</option>
          <option value="ellipsis">Ellipsis</option>
          <option value="string">String</option>
          <option value="initial">Initial</option>
          <option value="inherit">Inherit</option>
        </CategoryOption>
        <TypographyClamp value={lineClamp} onChange={handleChangeMany} />
      </CategorySection>
      <CategoryAdvanced>
        <TypographyTextShadow value={textShadow} onChange={handleChange('text-shadow')} />
        <TypographyFigures
          fontVariantNumeric={fontVariantNumeric}
          fontFeatureSettings={fontFeatureSettings}
          textFillColor={textFillColor}
          onChange={handleChange}
        />
        <CategorySection label="">
          <TypographySmoothing value={fontSmoothing} onChange={handleChangeMany} />
        </CategorySection>
      </CategoryAdvanced>
    </CategoryContainer>
  );
};

export default memo(Typography);
