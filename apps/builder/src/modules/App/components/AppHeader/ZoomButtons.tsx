import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, use, useMemo, memo } from 'react';

import AppContext from '@pmodules/App/AppContext';

import { CANVAS_ZOOMS, FIT_VALUE, zoomOptionsOf } from './zoomOptions';
import CanvasControlsContext from '../../CanvasControlsContext';

/**
 * How large what is in the canvas's place is drawn: the page's canvas, or a view that hands the header its own zoom
 * (a sketch) — one list in the builder, never a second in the view.
 */
const ZoomButtons = () => {
  const { zoom: canvasZoom = 1, setZoom: setCanvasZoom, displayMode } = use(AppContext);
  const { controls } = use(CanvasControlsContext);
  const zoom = controls ? controls.zoom : canvasZoom;
  const fit = controls?.fit;
  const { options, value } = useMemo(
    () => zoomOptionsOf(controls ? controls.zoomLevels : CANVAS_ZOOMS, zoom),
    [controls, zoom]
  );

  const handleChange = useCallback(
    (next: string) => {
      if (next === FIT_VALUE) {
        fit?.();

        return;
      }

      const parsed = parseFloat(next);
      if (controls) {
        controls.setZoom(parsed);

        return;
      }

      setCanvasZoom(parsed);
    },
    [controls, fit, setCanvasZoom]
  );

  const width = useMemo(() => {
    if (displayMode === 'desktop') {
      return 1440;
    }

    if (displayMode === 'tablet') {
      return 768;
    }

    return 425;
  }, [displayMode]);

  return (
    <div className="flex items-center gap-2 min-[1920px]:gap-4">
      {/* The canvas's width in pixels, from 1,536 px up: a reading, and the room Publish needed under it. */}
      {!controls && (
        <div className="hidden text-xs font-bold whitespace-nowrap min-[1920px]:inline">
          {Math.floor(width / zoom)} PX
        </div>
      )}
      <Select size="sm" className="w-20" value={value} onChange={handleChange}>
        {fit && <option value={FIT_VALUE}>Show all</option>}
        {options.map(option => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
    </div>
  );
};

export default memo(ZoomButtons);
