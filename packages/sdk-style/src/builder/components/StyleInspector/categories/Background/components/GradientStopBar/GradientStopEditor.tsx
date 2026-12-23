import CategoryOption from '../../../../components/CategoryOption';
import { asText } from '../../../../cssValues';

import type { GradientStop } from '../../helpers/backgroundParser';
import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';

type GradientStopEditorProps = {
  stop: GradientStop;
  onColorChange: (color: string) => void;
  onPositionChange: (value: string) => void;
};

const POSITION_UNITS = [
  { label: '%', value: '%' },
  { label: 'PX', value: 'px' }
];

const NO_WORDS: string[] = [];

/** The selected stop's color and where on the bar it is. */
const GradientStopEditor = ({ stop, onColorChange, onPositionChange }: GradientStopEditorProps) => {
  const handleColor = (value: StyleValue | Record<StyleCategory, StyleValue> | boolean) => onColorChange(asText(value));

  const handlePosition = (value: StyleValue | Record<StyleCategory, StyleValue> | boolean) =>
    onPositionChange(asText(value));

  return (
    <>
      <CategoryOption label="Stop color" type="color" value={stop.color} onChange={handleColor} />
      <CategoryOption
        label="Stop at"
        type="metric"
        value={stop.position}
        units={POSITION_UNITS}
        allowedWords={NO_WORDS}
        min={-Infinity}
        onChange={handlePosition}
      />
    </>
  );
};

export default GradientStopEditor;
