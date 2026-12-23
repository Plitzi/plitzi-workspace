import CategoryGroup from '../../components/CategoryGroup';
import CategoryOption from '../../components/CategoryOption';

import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';

export type OthersSvgProps = {
  fill?: StyleValue;
  stroke?: StyleValue;
  strokeWidth?: StyleValue;
  onChange?: (category: StyleCategory) => (value: StyleValue | Record<StyleCategory, StyleValue> | boolean) => void;
};

const OthersSvg = ({ fill, stroke, strokeWidth, onChange }: OthersSvgProps) => {
  return (
    <CategoryGroup title="SVG">
      <CategoryOption keys={['fill']} label="Fill" type="color" value={fill} onChange={onChange?.('fill')} />
      <CategoryOption keys={['stroke']} label="Stroke" type="color" value={stroke} onChange={onChange?.('stroke')} />
      <CategoryOption
        keys={['stroke-width']}
        label="Stroke width"
        value={strokeWidth}
        onChange={onChange?.('stroke-width')}
      />
    </CategoryGroup>
  );
};

export default OthersSvg;
