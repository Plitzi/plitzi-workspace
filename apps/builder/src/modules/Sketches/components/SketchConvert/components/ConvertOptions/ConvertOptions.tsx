import Button from '@plitzi/plitzi-ui/Button';
import { useCallback } from 'react';

import { SKETCH_CONVERT_PRESETS, SKETCH_DRAFT_LEFT_OUT } from '@plitzi/sdk-authoring';
import Disclosure from '@pmodules/App/components/Disclosure';

import { CONVERT_PARTS, isConvertPart, nodeNameOf, withPart } from '../../../../helpers/convert';
import LayoutChoice from '../LayoutChoice';
import PartToggle from '../PartToggle';

import type { SketchConversion, SketchConvertPart, SketchLayout } from '@plitzi/sdk-authoring';
import type { SketchNode, SketchPage } from '@plitzi/sdk-shared/sketch';
import type { Dispatch, SetStateAction } from 'react';

export type ConvertOptionsProps = {
  page: SketchPage;
  conversion: SketchConversion;
  /** The layers that place what they hold: each laid out as found, or as chosen here. */
  holders: readonly { id: string; label: string }[];
  topLayers: readonly SketchNode[];
  parts: SketchConvertPart[];
  onParts: Dispatch<SetStateAction<SketchConvertPart[]>>;
  /** The layers taken; none named is all of them. */
  layers: string[];
  onLayers: Dispatch<SetStateAction<string[]>>;
  layouts: Record<string, SketchLayout>;
  onLayouts: Dispatch<SetStateAction<Record<string, SketchLayout>>>;
  /** A draft: only its structure goes, whatever is chosen. */
  wireframe: boolean;
};

/**
 * What of the page goes to the space and how its free layers are laid out. Most take everything as it was found, so it is
 * folded under what is chosen now — with what will not adapt to a phone said there too.
 */
const ConvertOptions = ({
  page,
  conversion,
  holders,
  topLayers,
  parts,
  onParts,
  layers,
  onLayers,
  layouts,
  onLayouts,
  wireframe
}: ConvertOptionsProps) => {
  const leftOut = (part: SketchConvertPart) => wireframe && SKETCH_DRAFT_LEFT_OUT.has(part);
  const taken = CONVERT_PARTS.filter(
    ({ part }) => part === 'structure' || (parts.includes(part) && !leftOut(part))
  ).length;
  const whole = taken === CONVERT_PARTS.length && layers.length === 0;
  const fixed = holders.filter(holder => conversion.positioned.includes(holder.id)).length;
  const summary = [
    whole ? 'Everything' : `${String(taken)} of ${String(CONVERT_PARTS.length)}`,
    ...(layers.length > 0 ? [`${String(layers.length)} of ${String(topLayers.length)} layers`] : []),
    ...(fixed > 0 ? [`${String(fixed)} with fixed positions`] : [])
  ].join(' · ');

  const handlePart = useCallback(
    (id: string, on: boolean) => {
      if (isConvertPart(id)) {
        onParts(current => withPart(current, id, on));
      }
    },
    [onParts]
  );

  const handlePresetStructure = useCallback(
    () => onParts([...SKETCH_CONVERT_PRESETS['structure-and-style']]),
    [onParts]
  );

  const handlePresetEverything = useCallback(() => onParts([...SKETCH_CONVERT_PRESETS.everything]), [onParts]);

  const handleLayer = useCallback(
    (id: string, on: boolean) =>
      onLayers(current => {
        const all = current.length === 0 ? topLayers.map(node => node.id) : current;
        const next = on ? [...new Set([...all, id])] : all.filter(each => each !== id);

        return next.length === topLayers.length ? [] : next;
      }),
    [onLayers, topLayers]
  );

  const handleLayout = useCallback(
    (id: string, value: SketchLayout | 'found') =>
      onLayouts(current => {
        const { [id]: _was, ...rest } = current;

        return value === 'found' ? rest : { ...rest, [id]: value };
      }),
    [onLayouts]
  );

  return (
    <Disclosure dense label="What to include" summary={summary} className="border-ui-line rounded border">
      <div className="flex flex-col gap-2 p-3">
        <div className="flex gap-1">
          <Button size="xs" intent="secondary" onClick={handlePresetEverything}>
            Everything
          </Button>
          <Button size="xs" intent="secondary" onClick={handlePresetStructure}>
            Structure and style
          </Button>
        </div>
        <ul className="flex flex-col gap-1">
          {CONVERT_PARTS.map(entry => (
            <PartToggle
              key={entry.part}
              id={entry.part}
              label={entry.label}
              hint={entry.off}
              checked={entry.part === 'structure' || (parts.includes(entry.part) && !leftOut(entry.part))}
              disabled={entry.part === 'structure' || leftOut(entry.part)}
              onToggle={handlePart}
            />
          ))}
        </ul>
      </div>
      {topLayers.length > 1 && (
        <div className="flex flex-col gap-2 p-3">
          <h3 className="text-ui-fg text-xs font-semibold">Layers to include</h3>
          <ul className="flex flex-col gap-1">
            {topLayers.map(node => (
              <PartToggle
                key={node.id}
                id={node.id}
                label={nodeNameOf(page, node.id)}
                checked={layers.length === 0 || layers.includes(node.id)}
                onToggle={handleLayer}
              />
            ))}
          </ul>
        </div>
      )}
      {holders.length > 0 && (
        <div className="flex flex-col gap-2 p-3">
          <h3 className="text-ui-fg text-xs font-semibold">How to lay out free layers</h3>
          <ul className="flex flex-col gap-2">
            {holders.map(holder => (
              <LayoutChoice
                key={holder.id}
                id={holder.id}
                label={holder.label}
                value={layouts[holder.id] ?? 'found'}
                positioned={conversion.positioned.includes(holder.id)}
                onChange={handleLayout}
              />
            ))}
          </ul>
        </div>
      )}
    </Disclosure>
  );
};

export default ConvertOptions;
