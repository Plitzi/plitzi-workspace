import CategoryGroup from '../../components/CategoryGroup';
import CategoryOption from '../../components/CategoryOption';
import CategorySection from '../../components/CategorySection';

import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';

export type OthersFormProps = {
  appearance?: StyleValue;
  accentColor?: StyleValue;
  caretColor?: StyleValue;
  colorScheme?: StyleValue;
  onChange?: (category: StyleCategory) => (value: StyleValue | Record<StyleCategory, StyleValue> | boolean) => void;
};

const OthersForm = ({ appearance, accentColor, caretColor, colorScheme, onChange }: OthersFormProps) => {
  return (
    <CategoryGroup title="Form controls">
      <CategoryOption
        keys={['appearance']}
        label="Appearance"
        value={appearance}
        onChange={onChange?.('appearance')}
        type="select"
      >
        <option value="auto">Auto</option>
        <option value="none">None</option>
      </CategoryOption>
      <CategorySection label="Color scheme" keys={['color-scheme']}>
        <CategoryOption value={colorScheme} onChange={onChange?.('color-scheme')} type="select">
          <option value="normal">Normal</option>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
          <option value="light dark">Light dark</option>
        </CategoryOption>
      </CategorySection>
      <CategoryOption
        keys={['accent-color']}
        label="Accent"
        type="color"
        value={accentColor}
        onChange={onChange?.('accent-color')}
      />
      <CategoryOption
        keys={['caret-color']}
        label="Caret"
        type="color"
        value={caretColor}
        onChange={onChange?.('caret-color')}
      />
    </CategoryGroup>
  );
};

export default OthersForm;
