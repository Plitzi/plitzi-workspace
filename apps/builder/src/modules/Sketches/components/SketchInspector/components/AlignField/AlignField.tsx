import clsx from 'clsx';
import { useCallback } from 'react';

import { SKETCH_TEXT_ALIGNS } from '@plitzi/sdk-shared/sketch';

import type { SketchTextAlign } from '@plitzi/sdk-shared/sketch';

const SAID: Record<SketchTextAlign, { icon: string; label: string }> = {
  start: { icon: 'fa-solid fa-align-left', label: 'Align to the start' },
  center: { icon: 'fa-solid fa-align-center', label: 'Centre' },
  end: { icon: 'fa-solid fa-align-right', label: 'Align to the end' }
};

export type AlignFieldProps = {
  /** None, the start: how words are drawn when nothing is said. */
  value: SketchTextAlign | undefined;
  onChange: (align: SketchTextAlign) => void;
};

type AlignButtonProps = { align: SketchTextAlign; pressed: boolean; onPick: (align: SketchTextAlign) => void };

const AlignButton = ({ align, pressed, onPick }: AlignButtonProps) => {
  const handleClick = useCallback(() => onPick(align), [align, onPick]);

  return (
    <button
      type="button"
      aria-label={SAID[align].label}
      title={SAID[align].label}
      aria-pressed={pressed}
      className={clsx(
        'focus-visible:ring-primary-500 flex h-6 grow cursor-pointer items-center justify-center rounded text-[11px] outline-none focus-visible:ring-2',
        { 'bg-ui-panel text-ui-fg shadow-sm': pressed, 'text-ui-fg-subtle hover:text-ui-fg': !pressed }
      )}
      onClick={handleClick}
    >
      <i className={SAID[align].icon} aria-hidden />
    </button>
  );
};

/** Where words sit in their box, as a type tool's three buttons: the start when nothing is said. */
const AlignField = ({ value = 'start', onChange }: AlignFieldProps) => (
  <div className="flex min-w-0 flex-col gap-0.5">
    <span className="text-ui-fg-subtle text-[11px] leading-4">Align</span>
    <div role="group" aria-label="Align" className="bg-ui-raised flex gap-0.5 rounded-md p-0.5">
      {SKETCH_TEXT_ALIGNS.map(align => (
        <AlignButton key={align} align={align} pressed={value === align} onPick={onChange} />
      ))}
    </div>
  </div>
);

export default AlignField;
