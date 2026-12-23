import Button from '@plitzi/plitzi-ui/Button';
import MarginBottom from '@plitzi/plitzi-ui/icons/MarginBottom';
import MarginLeft from '@plitzi/plitzi-ui/icons/MarginLeft';
import MarginRight from '@plitzi/plitzi-ui/icons/MarginRight';
import MarginTop from '@plitzi/plitzi-ui/icons/MarginTop';
import PaddingBottom from '@plitzi/plitzi-ui/icons/PaddingBottom';
import PaddingLeft from '@plitzi/plitzi-ui/icons/PaddingLeft';
import PaddingRight from '@plitzi/plitzi-ui/icons/PaddingRight';
import PaddingTop from '@plitzi/plitzi-ui/icons/PaddingTop';
import MetricInput from '@plitzi/plitzi-ui/MetricInput';
import clsx from 'clsx';

import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';

const iconsMap = {
  'margin-top': <MarginTop />,
  'margin-bottom': <MarginBottom />,
  'margin-left': <MarginLeft />,
  'margin-right': <MarginRight />,
  'padding-top': <PaddingTop />,
  'padding-bottom': <PaddingBottom />,
  'padding-left': <PaddingLeft />,
  'padding-right': <PaddingRight />
} as const;

export type SpacingEditorProps = {
  fragmentSelected: StyleCategory;
  value?: StyleValue;
  onChange?: (type: StyleCategory, value: StyleValue) => void;
};

const units = [
  { label: 'PX', value: 'px' },
  { label: 'VW', value: 'vw' },
  { label: 'VH', value: 'vh' },
  { label: '%', value: '%' },
  { label: 'EM', value: 'em' },
  { label: 'REM', value: 'rem' },
  { label: 'DVH', value: 'dvh' },
  { label: 'DVW', value: 'dvw' },
  { label: 'LVH', value: 'lvh' },
  { label: 'LVW', value: 'lvw' }
];

const MARGIN_WORDS = ['auto'];

/** What a side is most often given, a press away. */
const PRESETS = ['0', '10', '20', '40', '60', '100', '140', '220'];

const SpacingEditor = ({ fragmentSelected, value, onChange }: SpacingEditorProps) => {
  const handleClick = (partialValue: StyleValue) => () => onChange?.(fragmentSelected, partialValue);

  const handleChange = (partialValue: StyleValue) => onChange?.(fragmentSelected, partialValue);

  const isMargin = fragmentSelected.startsWith('margin');
  const name = fragmentSelected.replace('-', ' ');

  return (
    <div className="border-ui-line flex flex-col gap-2 rounded-sm border p-2 select-none">
      <div className="grid grid-cols-2 items-center gap-2">
        <div className="text-ui-fg flex min-w-0 items-center gap-1.5 text-xs [&_svg]:size-4 [&_svg]:shrink-0 @max-[13rem]:[&_svg]:hidden">
          {iconsMap[fragmentSelected as keyof typeof iconsMap]}
          <span className="block truncate first-letter:uppercase">{name}</span>
        </div>
        <MetricInput
          aria-label={name}
          value={value === undefined ? undefined : String(value)}
          size="xs"
          onChange={handleChange}
          min={isMargin ? -Infinity : 0}
          units={units}
          allowedWords={isMargin ? MARGIN_WORDS : undefined}
        />
      </div>
      <div className={clsx('grid gap-1', { 'grid-cols-5': isMargin, 'grid-cols-4': !isMargin })}>
        {isMargin && (
          <Button intent="secondary" size="xs" className="bg-ui-raised col-span-2 px-0" onClick={handleClick('auto')}>
            Auto
          </Button>
        )}
        {PRESETS.map(preset => (
          <Button
            key={preset}
            intent="secondary"
            size="xs"
            className="bg-ui-raised px-0"
            onClick={handleClick(`${preset}px`)}
          >
            {preset}
          </Button>
        ))}
      </div>
    </div>
  );
};

export default SpacingEditor;
