import { useCallback, useMemo } from 'react';

import { FRAME_PROPERTIES, frameStyle, NO_INHERIT, otherRules, startingValue, withRule } from './helpers';
import OtherRule from './OtherRule';
import BoxShadow from '../../categories/Effects/BoxShadow';
import Filter from '../../categories/Effects/Filters/Filter';
import Transform from '../../categories/Effects/Transform';
import { asText } from '../../cssValues';
import StyleInspectorProvider from '../../StyleInspectorProvider';
import CategoryOption from '../CategoryOption';
import CategorySection from '../CategorySection';

import type { StyleCategory, StyleItem, StyleObject, StyleValue } from '@plitzi/sdk-shared';
import type { KeyframeRules } from '@plitzi/sdk-shared/style';

export type FrameInspectorProps = {
  /** The frame's rules, kebab-case longhands as the space keeps them. */
  rules: KeyframeRules;
  onChange: (rules: KeyframeRules) => void;
};

type OptionValue = StyleValue | Record<StyleCategory, StyleValue> | boolean;

/**
 * One frame of a keyframes, edited with the style inspector's own controls — what an animation moves off the main
 * thread first (opacity, transform, filters), its colours, then any property of the vocabulary — read and written as
 * the frame's rules.
 */
const FrameInspector = ({ rules, onChange }: FrameInspectorProps) => {
  // The inspector edits a class: the frame is shown as one, its rules its own.
  const selector = useMemo<StyleItem>(
    () => ({ name: 'keyframe', type: 'class', attributes: { base: { default: frameStyle(rules) } }, cache: '' }),
    [rules]
  );

  const handleInspectorChange = useCallback(
    (path?: StyleCategory, values?: StyleObject | StyleValue) => {
      if (path) {
        onChange(withRule(rules, path, typeof values === 'object' ? undefined : values));

        return;
      }

      if (values && typeof values === 'object') {
        onChange(
          Object.entries(values).reduce<KeyframeRules>((next, [key, value]) => withRule(next, key, value), rules)
        );
      }
    },
    [onChange, rules]
  );

  const handleChange = useCallback(
    (key: string) => (value: OptionValue) => onChange(withRule(rules, key, asText(value))),
    [onChange, rules]
  );

  const handleRemove = useCallback((key: string) => onChange(withRule(rules, key, undefined)), [onChange, rules]);

  const handleAdd = useCallback(
    (value: OptionValue) => {
      const key = asText(value);
      if (key && !Object.hasOwn(rules, key)) {
        onChange({ ...rules, [key]: startingValue(key) });
      }
    },
    [onChange, rules]
  );

  const others = otherRules(rules);
  const absent = FRAME_PROPERTIES.filter(key => !Object.hasOwn(rules, key));

  return (
    <StyleInspectorProvider
      selector={selector}
      inheritData={NO_INHERIT}
      displayMode="desktop"
      onChange={handleInspectorChange}
    >
      <div className="flex flex-col gap-2">
        <CategorySection label="">
          <CategoryOption
            keys={['opacity']}
            label="Opacity"
            type="metric"
            value={rules.opacity}
            onChange={handleChange('opacity')}
          />
        </CategorySection>
        <Transform value={rules.transform} onChange={handleChange('transform')} />
        <Filter value={rules.filter} onChange={handleChange('filter')} />
        <BoxShadow value={rules['box-shadow']} onChange={handleChange('box-shadow')} />
        <CategorySection label="">
          <CategoryOption
            keys={['background-color']}
            label="Background"
            type="color"
            value={rules['background-color']}
            onChange={handleChange('background-color')}
          />
          <CategoryOption
            keys={['color']}
            label="Text"
            type="color"
            value={rules.color}
            onChange={handleChange('color')}
          />
        </CategorySection>
        {others.map(([key, value]) => (
          <OtherRule key={key} property={key} value={value} onChange={handleChange} onRemove={handleRemove} />
        ))}
        <CategoryOption label="Another property" type="select" value="" onChange={handleAdd}>
          <option value="">Choose one…</option>
          {absent.map(key => (
            <option key={key} value={key}>
              {key}
            </option>
          ))}
        </CategoryOption>
      </div>
    </StyleInspectorProvider>
  );
};

export default FrameInspector;
