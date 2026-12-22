import { useCallback, useRef } from 'react';

import { animationSummary } from './helpers';
import CategoryOption from '../../../components/CategoryOption';
import ValueListItem from '../../../components/ValueListItem';
import { asText } from '../../../cssValues';
import TransitionEasing from '../Transition/TransitionEasing';

import type { AnimationValue } from './helpers';
import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';

export type AnimationItemProps = {
  value: AnimationValue;
  /** The space's keyframes, by name: what it may play. */
  names: string[];
  onChange: (value: AnimationValue) => void;
  onRemove: () => void;
};

type OptionValue = StyleValue | Record<StyleCategory, StyleValue> | boolean;

const TIME_UNITS = [
  { label: 'MS', value: 'ms' },
  { label: 'S', value: 's' }
];

/** One animation of the list: the keyframes it plays, how long, how often, which way and what it keeps. */
const AnimationItem = ({ value, names, onRemove, onChange }: AnimationItemProps) => {
  const valueRef = useRef(value);
  valueRef.current = value;

  const handleChange = useCallback(
    (part: keyof AnimationValue) => (partValue: OptionValue) =>
      onChange({ ...valueRef.current, [part]: asText(partValue) }),
    [onChange]
  );

  const handleChangeEasing = useCallback((easing: string) => handleChange('easing')(easing), [handleChange]);

  const declared = names.includes(value.name) || value.name === 'none';

  return (
    <ValueListItem
      summary={animationSummary(value)}
      title="Animation"
      removeLabel="Remove animation"
      onRemove={onRemove}
    >
      <CategoryOption label="Keyframes" type="select" value={value.name} onChange={handleChange('name')}>
        <option value="none">None</option>
        {!declared && (
          <optgroup label="These keyframes do not exist, so nothing moves">
            <option value={value.name}>{value.name}</option>
          </optgroup>
        )}
        {names.length > 0 && (
          <optgroup label="The space's keyframes">
            {names.map(name => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </optgroup>
        )}
      </CategoryOption>
      <div className="grid grid-cols-2 gap-2">
        <CategoryOption
          label="Duration"
          type="metric"
          value={value.duration}
          units={TIME_UNITS}
          min={0}
          onChange={handleChange('duration')}
        />
        <CategoryOption
          label="Delay"
          type="metric"
          value={value.delay}
          units={TIME_UNITS}
          min={-Infinity}
          onChange={handleChange('delay')}
        />
      </div>
      <TransitionEasing value={value.easing} onChange={handleChangeEasing} />
      <div className="grid grid-cols-2 gap-2">
        <CategoryOption label="Repeats" type="input" value={value.iterations} onChange={handleChange('iterations')} />
        <CategoryOption label="Direction" type="select" value={value.direction} onChange={handleChange('direction')}>
          <option value="normal">Normal</option>
          <option value="reverse">Reverse</option>
          <option value="alternate">Alternate</option>
          <option value="alternate-reverse">Alternate reverse</option>
        </CategoryOption>
        <CategoryOption label="Keeps" type="select" value={value.fillMode} onChange={handleChange('fillMode')}>
          <option value="none">Nothing</option>
          <option value="forwards">Keep the last frame</option>
          <option value="backwards">Show the first frame during the delay</option>
          <option value="both">Both</option>
        </CategoryOption>
        <CategoryOption label="State" type="select" value={value.playState} onChange={handleChange('playState')}>
          <option value="running">Running</option>
          <option value="paused">Paused</option>
        </CategoryOption>
      </div>
    </ValueListItem>
  );
};

export default AnimationItem;
