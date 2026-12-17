import { use, useCallback } from 'react';

import AnimationItem from './AnimationItem';
import { ANIMATION_KEYS, newAnimation, parseAnimations, serializeAnimations } from './helpers';
import useSpaceKeyframes from '../../../../../hooks/useSpaceKeyframes';
import ValueList from '../../../components/ValueList';
import StyleInspectorContext from '../../../StyleInspectorContext';

import type { AnimationKey, AnimationValue } from './helpers';

export type AnimationProps = {
  /** The class's animation longhands as the inspector reads them. */
  values: Partial<Record<AnimationKey, unknown>>;
};

/**
 * A class's animations: a row each — a class may play several (`rl-bloom, rl-spin`) —, its keyframes picked among the
 * space's own. Kept in the `animation-*` longhands, a list each, written together.
 */
const Animation = ({ values }: AnimationProps) => {
  const { setValue } = use(StyleInspectorContext);
  // Every keyframes a class may play: the editor's and those written by hand in the space's CSS.
  const { names } = useSpaceKeyframes();
  const animations = parseAnimations(values);

  const emit = useCallback((next: AnimationValue[]) => setValue(undefined, serializeAnimations(next)), [setValue]);

  const handleRemoveItem = (index: number) => () => emit(animations.filter((_, i) => i !== index));

  const handleChangeItem = (index: number) => (item: AnimationValue) =>
    emit(animations.map((animation, i) => (i === index ? item : animation)));

  const handleAdd = () => emit([...animations, newAnimation(names[0])]);

  return (
    <ValueList label="Animations" keys={[...ANIMATION_KEYS]} addLabel="Add animation" onAdd={handleAdd}>
      {animations.length > 0 &&
        animations.map((animation, index) => (
          <AnimationItem
            key={index}
            value={animation}
            names={names}
            onChange={handleChangeItem(index)}
            onRemove={handleRemoveItem(index)}
          />
        ))}
    </ValueList>
  );
};

export default Animation;
