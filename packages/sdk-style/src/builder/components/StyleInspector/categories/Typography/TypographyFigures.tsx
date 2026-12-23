import TypographySmoothing from './TypographySmoothing';
import CategoryOption from '../../components/CategoryOption';

import type { StyleCategory, StyleObject, StyleValue } from '@plitzi/sdk-shared';

export type TypographyFiguresProps = {
  hyphens?: StyleValue;
  fontVariantNumeric?: StyleValue;
  fontFeatureSettings?: StyleValue;
  /** Safari's and Chromium's value, which names the pair. */
  fontSmoothing?: StyleValue;
  textFillColor?: StyleValue;
  onChange?: (category: StyleCategory) => (value: StyleValue | Record<StyleCategory, StyleValue> | boolean) => void;
  onChangeMany?: (values: StyleObject) => void;
};

/**
 * How words break and glyphs are drawn: hyphens, numbers that line up in a column, the font's own optional features, macOS's smoothing, and the fill
 * that text painted with its background (`background-clip: text`) needs made transparent.
 */
const TypographyFigures = ({
  hyphens,
  fontVariantNumeric,
  fontFeatureSettings,
  fontSmoothing,
  textFillColor,
  onChange,
  onChangeMany
}: TypographyFiguresProps) => (
  <>
    <CategoryOption keys={['hyphens']} label="Hyphens" value={hyphens} onChange={onChange?.('hyphens')} type="select">
      <option value="none">None</option>
      <option value="manual">Manual</option>
      <option value="auto">Auto</option>
    </CategoryOption>
    <CategoryOption
      keys={['font-variant-numeric']}
      label="Numbers"
      value={fontVariantNumeric}
      onChange={onChange?.('font-variant-numeric')}
      type="select"
    >
      <option value="normal">Normal</option>
      <option value="tabular-nums">Tabular</option>
      <option value="proportional-nums">Proportional</option>
      <option value="lining-nums">Lining</option>
      <option value="oldstyle-nums">Old style</option>
      <option value="slashed-zero">Slashed zero</option>
      <option value="tabular-nums slashed-zero">Tabular, slashed zero</option>
    </CategoryOption>
    <TypographySmoothing value={fontSmoothing} onChange={onChangeMany} />
    <CategoryOption
      keys={['-webkit-text-fill-color']}
      label="Text fill"
      type="color"
      value={textFillColor}
      onChange={onChange?.('-webkit-text-fill-color')}
    />
    <CategoryOption
      keys={['font-feature-settings']}
      label="Font features"
      room="line"
      value={fontFeatureSettings}
      onChange={onChange?.('font-feature-settings')}
      type="input"
    />
  </>
);

export default TypographyFigures;
