import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, use, useMemo, memo } from 'react';

import AppContext from '@pmodules/App/AppContext';

import { CANVAS_ZOOMS, FIT_VALUE, fitLabel, zoomOptionsOf } from './zoomOptions';
import CanvasControlsContext from '../../CanvasControlsContext';

/**
 * How large what is in the canvas's place is drawn: the page's canvas, or a view that hands the header its own zoom
 * (a sketch) — one list in the builder, never a second in the view.
 */
const ZoomButtons = () => {
  const { zoom: canvasZoom, setZoom: setCanvasZoom } = use(AppContext);
  const { controls, view } = use(CanvasControlsContext);
  const zoom = controls ? controls.zoom : canvasZoom === 'fit' ? undefined : canvasZoom;
  const fit = controls?.fit;
  const { options, value } = useMemo(
    () => zoomOptionsOf(controls ? controls.zoomLevels : CANVAS_ZOOMS, zoom),
    [controls, zoom]
  );

  const handleChange = useCallback(
    (next: string) => {
      if (next === FIT_VALUE) {
        if (controls) {
          fit?.();
        } else {
          setCanvasZoom('fit');
        }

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

  return (
    <div className="flex items-center gap-2 min-[1920px]:gap-4">
      {/* How wide the page is laid out, from 1,920 px up: a reading, and the room Publish needed under it. */}
      {!controls && view && (
        <div className="hidden text-xs font-bold whitespace-nowrap min-[1920px]:inline">{view.width} px</div>
      )}
      <Select size="sm" className="w-28 max-[1279px]:w-26" aria-label="Zoom" value={value} onChange={handleChange}>
        {fit && <option value={FIT_VALUE}>Show all</option>}
        {!controls && <option value={FIT_VALUE}>{zoom === undefined ? fitLabel(view?.scale) : 'Fit'}</option>}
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
