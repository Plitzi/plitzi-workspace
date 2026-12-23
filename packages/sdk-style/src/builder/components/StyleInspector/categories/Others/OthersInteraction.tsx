import CategoryAdvanced from '../../components/CategoryAdvanced';
import CategoryGroup from '../../components/CategoryGroup';
import CategoryOption from '../../components/CategoryOption';

import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';

export type OthersInteractionProps = {
  pointerEvents?: StyleValue;
  userSelect?: StyleValue;
  touchAction?: StyleValue;
  resize?: StyleValue;
  onChange?: (category: StyleCategory) => (value: StyleValue | Record<StyleCategory, StyleValue> | boolean) => void;
};

const OthersInteraction = ({ pointerEvents, userSelect, touchAction, resize, onChange }: OthersInteractionProps) => {
  return (
    <CategoryGroup title="Interaction">
      <CategoryOption
        keys={['pointer-events']}
        label="Pointer"
        value={pointerEvents}
        onChange={onChange?.('pointer-events')}
        type="select"
      >
        <option value="auto">Auto</option>
        <option value="none">None</option>
      </CategoryOption>
      <CategoryOption
        keys={['user-select']}
        label="Selection"
        value={userSelect}
        onChange={onChange?.('user-select')}
        type="select"
      >
        <option value="auto">Auto</option>
        <option value="none">None</option>
        <option value="text">Text</option>
        <option value="all">All</option>
        <option value="contain">Contain</option>
      </CategoryOption>
      <CategoryAdvanced>
        <CategoryOption
          keys={['touch-action']}
          label="Touch"
          value={touchAction}
          onChange={onChange?.('touch-action')}
          type="select"
        >
          <option value="auto">Auto</option>
          <option value="none">None</option>
          <option value="pan-x">Pan X</option>
          <option value="pan-y">Pan Y</option>
          <option value="manipulation">Manipulation</option>
        </CategoryOption>
        <CategoryOption keys={['resize']} label="Resize" value={resize} onChange={onChange?.('resize')} type="select">
          <option value="none">None</option>
          <option value="both">Both</option>
          <option value="horizontal">Horizontal</option>
          <option value="vertical">Vertical</option>
        </CategoryOption>
      </CategoryAdvanced>
    </CategoryGroup>
  );
};

export default OthersInteraction;
