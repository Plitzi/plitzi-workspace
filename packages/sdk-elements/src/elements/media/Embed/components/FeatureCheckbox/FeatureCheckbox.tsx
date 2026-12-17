import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import { useCallback } from 'react';

import type { FrameFeature } from '@plitzi/sdk-shared/frames';
import type { ChangeEvent } from 'react';

export type FeatureCheckboxProps = {
  feature: FrameFeature;
  label: string;
  checked: boolean;
  onToggle: (feature: FrameFeature, on: boolean) => void;
};

/** One feature the page inside the frame may use, on or off. */
const FeatureCheckbox = ({ feature, label, checked, onToggle }: FeatureCheckboxProps) => {
  const handleChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => onToggle(feature, e.target.checked),
    [feature, onToggle]
  );

  return <Checkbox checked={checked} onChange={handleChange} label={label} size="xs" />;
};

export default FeatureCheckbox;
