import clsx from 'clsx';
import { useCallback } from 'react';

import ViewTabs from '@pmodules/App/components/ViewTabs';

import { COMPARE_DEVICES, COMPARE_HINTS, COMPARE_MODES } from './compare';

import type { CompareDevice, CompareMode, CompareView } from './compare';

export type CompareControlsProps = {
  view: CompareView;
  onView: (view: CompareView) => void;
  /** In a row, as a tab's bar; stacked, as the preview's panel beside the canvas. */
  stacked?: boolean;
};

/** How a comparison is looked at: side by side, slider or difference; the device's width; scrolled together or not. */
const CompareControls = ({ view, onView, stacked = false }: CompareControlsProps) => {
  const handleMode = useCallback((mode: CompareMode) => onView({ ...view, mode }), [onView, view]);
  const handleDevice = useCallback((device: CompareDevice) => onView({ ...view, device }), [onView, view]);
  const handleTogether = useCallback(() => onView({ ...view, together: !view.together }), [onView, view]);
  const handleMarked = useCallback(() => onView({ ...view, marked: !view.marked }), [onView, view]);
  const hint = COMPARE_HINTS[view.mode];

  return (
    <div className={clsx('flex gap-2', stacked ? 'flex-col items-start' : 'flex-wrap items-center gap-x-4')}>
      <ViewTabs label="Compare as" size="xs" tabs={COMPARE_MODES} selected={view.mode} onSelect={handleMode} />
      <ViewTabs label="Device" size="xs" tabs={COMPARE_DEVICES} selected={view.device} onSelect={handleDevice} />
      <label className="text-ui-fg-muted flex cursor-pointer items-center gap-1.5 text-[11px]">
        <input type="checkbox" checked={view.together} onChange={handleTogether} />
        Scroll together
      </label>
      <label className="text-ui-fg-muted flex cursor-pointer items-center gap-1.5 text-[11px]">
        <input type="checkbox" checked={view.marked} onChange={handleMarked} />
        Outline what the branch changes
      </label>
      {hint && <span className="text-ui-fg-subtle text-[11px]">{hint}</span>}
    </div>
  );
};

export default CompareControls;
