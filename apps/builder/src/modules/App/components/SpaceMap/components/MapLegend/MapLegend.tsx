import clsx from 'clsx';
import { useCallback } from 'react';

import { CARD_TONES } from '../../helpers/cardTones';
import { ACCESS_LEVELS, MAP_ARROWS, MAP_LAYERS } from '../../types';

import type { AccessLevel, MapArrow, MapLayer } from '../../types';
import type { PointerEvent } from 'react';

export type MapLegendProps = {
  layers: ReadonlySet<MapLayer>;
  onToggleLayer: (layer: MapLayer) => void;
  /** The kinds of arrow left out. */
  hiddenArrows: ReadonlySet<MapArrow>;
  onToggleArrow: (arrow: MapArrow) => void;
  /** Every arrow at once; else only the card selected's, or the one under the pointer's. */
  allArrows: boolean;
  onToggleAllArrows: () => void;
  /** Folded to its heading, so the map has the corner back. */
  folded: boolean;
  onToggleFolded: () => void;
};

const LEVELS: AccessLevel[] = ['everyone', 'guests', 'signedIn'];

const keepPress = (e: PointerEvent) => e.stopPropagation();

const LayerSwitch = ({
  layer,
  label,
  says,
  on,
  onToggle
}: {
  layer: MapLayer;
  label: string;
  says: string;
  on: boolean;
  onToggle: (layer: MapLayer) => void;
}) => {
  const handleChange = useCallback(() => onToggle(layer), [layer, onToggle]);

  return (
    <label className="text-ui-fg flex cursor-pointer items-start gap-2 text-xs" title={says}>
      <input
        type="checkbox"
        className="accent-primary-500 mt-0.5 cursor-pointer"
        checked={on}
        onChange={handleChange}
      />
      <span className="flex flex-col">
        <span>{label}</span>
        <span className="text-ui-fg-subtle text-[11px] leading-snug">{says}</span>
      </span>
    </label>
  );
};

/** What the map shows, switched layer by layer; what each arrow and each stripe means; and the keys that move around. */
/** One kind of arrow: its stroke as the map draws it, and whether it is drawn. */
const ArrowSwitch = ({
  arrow,
  on,
  onToggle
}: {
  arrow: (typeof MAP_ARROWS)[number];
  on: boolean;
  onToggle: (arrow: MapArrow) => void;
}) => {
  const handleChange = useCallback(() => onToggle(arrow.id), [arrow.id, onToggle]);

  return (
    <label className="text-ui-fg flex cursor-pointer items-center gap-2 text-xs">
      <input type="checkbox" className="accent-primary-500 cursor-pointer" checked={on} onChange={handleChange} />
      <span
        className={clsx('h-0 w-5 shrink-0', arrow.dashed ? 'border-t-2 border-dashed' : 'h-0.5', arrow.tone, {
          'opacity-30': !on
        })}
      />
      {arrow.label}
    </label>
  );
};

const MapLegend = ({
  layers,
  onToggleLayer,
  hiddenArrows,
  onToggleArrow,
  allArrows,
  onToggleAllArrows,
  folded,
  onToggleFolded
}: MapLegendProps) => (
  <div
    className="border-ui-line dark:bg-ui-panel/95 absolute top-3 right-3 z-20 flex max-h-[calc(100%-5rem)] w-60 flex-col gap-2 overflow-y-auto rounded-xl border bg-white/95 px-3 py-2.5 shadow-sm backdrop-blur"
    onPointerDown={keepPress}
  >
    <button
      type="button"
      className="text-ui-fg-muted hover:text-ui-fg flex cursor-pointer items-center justify-between text-[11px] font-semibold tracking-wide uppercase"
      aria-expanded={!folded}
      onClick={onToggleFolded}
    >
      What the map shows
      <i className={clsx('fa-solid text-[10px]', folded ? 'fa-chevron-down' : 'fa-chevron-up')} />
    </button>
    {!folded && (
      <>
        {MAP_LAYERS.map(layer => (
          <LayerSwitch
            key={layer.id}
            layer={layer.id}
            label={layer.label}
            says={layer.says}
            on={layers.has(layer.id)}
            onToggle={onToggleLayer}
          />
        ))}
        <span className="border-ui-line text-ui-fg-muted mt-1 border-t pt-2 text-[11px] font-semibold tracking-wide uppercase">
          Cards
        </span>
        {Object.values(CARD_TONES).map(tone => (
          <span key={tone.label} className="text-ui-fg flex items-center gap-2 text-xs">
            <span className={clsx('h-3 w-5 shrink-0 rounded border', tone.swatch)} />
            {tone.label}
          </span>
        ))}
        <span className="text-ui-fg flex items-center gap-2 text-xs">
          <span className="h-3 w-5 shrink-0 rounded border border-amber-300 bg-amber-50 dark:border-amber-400/35 dark:bg-amber-400/10" />
          A folder of pages
        </span>
        <span className="border-ui-line text-ui-fg-muted mt-1 border-t pt-2 text-[11px] font-semibold tracking-wide uppercase">
          Arrows
        </span>
        {MAP_ARROWS.map(arrow => (
          <ArrowSwitch key={arrow.id} arrow={arrow} on={!hiddenArrows.has(arrow.id)} onToggle={onToggleArrow} />
        ))}
        <label
          className="text-ui-fg border-ui-line mt-1 flex cursor-pointer items-start gap-2 border-t pt-2 text-xs"
          title="Off, the map draws only the arrows of the card selected, or of the one under the pointer"
        >
          <input
            type="checkbox"
            className="accent-primary-500 mt-0.5 cursor-pointer"
            checked={allArrows}
            onChange={onToggleAllArrows}
          />
          <span className="flex flex-col">
            <span>Every arrow at once</span>
            <span className="text-ui-fg-subtle text-[11px] leading-snug">
              Off: only the selected card’s, or the one under the pointer
            </span>
          </span>
        </label>
        <span className="border-ui-line text-ui-fg-muted mt-1 border-t pt-2 text-[11px] font-semibold tracking-wide uppercase">
          Who can open a page
        </span>
        {LEVELS.map(level => (
          <span key={level} className="text-ui-fg flex items-center gap-2 text-xs">
            <span className={clsx('size-2 rounded-full', ACCESS_LEVELS[level].accent)} />
            {ACCESS_LEVELS[level].label}
          </span>
        ))}
        <span className="border-ui-line text-ui-fg-muted mt-1 border-t pt-2 text-[11px] leading-relaxed">
          Point at a card, or select it, to see what it runs, reaches and leads to; “Only what it touches” keeps just
          that. Double click opens it; drag a page onto a folder to move it; arrows walk the map, Space folds.
        </span>
      </>
    )}
  </div>
);

export default MapLegend;
