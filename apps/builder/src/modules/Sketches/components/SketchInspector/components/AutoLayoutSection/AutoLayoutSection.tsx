import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import { useCallback, useState } from 'react';

import { SKETCH_ALIGNS } from '@plitzi/sdk-shared/sketch';

import { autoLayout, freeLayer } from '../../../../helpers/autoLayout';
import ChoiceField from '../ChoiceField';

import type { AutoLayout } from '../../../../helpers/autoLayout';
import type { SketchAlign, SketchLayer, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

export type AutoLayoutSectionProps = {
  page: SketchPage;
  layer: SketchLayer;
  change: (operations: SketchOperation[]) => unknown;
};

const MODES = [
  { value: 'column', label: 'Column' },
  { value: 'row', label: 'Row' },
  { value: 'grid', label: 'Grid' }
] as const;

const ALIGNS = SKETCH_ALIGNS.map(value => ({ value, label: value }));

const numberOf = (value: string, fallback: number): number => {
  const read = Number(value);

  return Number.isFinite(read) && read >= 0 ? Math.round(read) : fallback;
};

/**
 * Auto-layout as an act, never a rule kept on the layer: its members laid out once in a column, a row or a grid, and
 * then each free to move where it is put — nothing moves without being asked. A layer an older sketch kept arranged
 * is offered to be made free where everything is.
 */
const AutoLayoutSection = ({ page, layer, change }: AutoLayoutSectionProps) => {
  const kept = layer.arrangement.mode === 'free' ? undefined : layer.arrangement;
  const [mode, setMode] = useState<AutoLayout['mode']>(kept?.mode ?? 'column');
  const [gap, setGap] = useState(String(kept?.gap ?? 16));
  const [padding, setPadding] = useState(String(kept?.padding ?? 16));
  const [align, setAlign] = useState<SketchAlign>(kept?.align ?? 'start');
  const [columns, setColumns] = useState(String(kept?.mode === 'grid' ? kept.columns : 3));

  const handleChoice = useCallback((name: string, value: string) => {
    if (name === 'mode' && (value === 'column' || value === 'row' || value === 'grid')) {
      setMode(value);
    }

    const aligned = SKETCH_ALIGNS.find(each => each === value);
    if (name === 'align' && aligned) {
      setAlign(aligned);
    }
  }, []);

  const handleLayOut = useCallback(() => {
    const spacing = { gap: numberOf(gap, 16), padding: numberOf(padding, 16), align };
    const how: AutoLayout =
      mode === 'grid' ? { mode, columns: Math.max(1, numberOf(columns, 3)), ...spacing } : { mode, ...spacing };
    const operations = autoLayout(page, layer.id, how);
    if (operations.length > 0) {
      change(operations);
    }
  }, [align, change, columns, gap, layer.id, mode, padding, page]);

  const handleFree = useCallback(() => change(freeLayer(page, layer.id)), [change, layer.id, page]);

  return (
    <section aria-label="Auto-layout" className="flex flex-col gap-2">
      <h4 className="text-ui-fg text-xs font-semibold">Auto-layout</h4>
      {kept && (
        <div className="flex flex-col gap-1.5">
          <p className="text-ui-fg-subtle text-xs">
            {`Its ${kept.mode} places what it holds: moving or taking out one moves the rest.`}
          </p>
          <Button size="xs" intent="secondary" onClick={handleFree}>
            Free them where they are
          </Button>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <ChoiceField name="mode" label="As a" value={mode} options={MODES} onChange={handleChoice} />
        <ChoiceField name="align" label="Align" value={align} options={ALIGNS} onChange={handleChoice} />
        <Input size="xs" label="Gap" type="number" value={gap} onChange={setGap} />
        <Input size="xs" label="Padding" type="number" value={padding} onChange={setPadding} />
        {mode === 'grid' && <Input size="xs" label="Columns" type="number" value={columns} onChange={setColumns} />}
      </div>
      <Button
        size="xs"
        intent="secondary"
        title="Lays out what it holds once; each stays free to move"
        onClick={handleLayOut}
      >
        <Button.Icon icon="fa-solid fa-table-columns" />
        Lay them out
      </Button>
      <p className="text-ui-fg-subtle text-xs">Laid out once: each then stays where it is, free to move.</p>
    </section>
  );
};

export default AutoLayoutSection;
