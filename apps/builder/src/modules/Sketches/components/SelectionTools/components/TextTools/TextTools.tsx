import Select from '@plitzi/plitzi-ui/Select';
import { useCallback } from 'react';

import { sketchTypeOf } from '@plitzi/sdk-authoring';

import { lookOperations, nextSize, TEXT_ALIGN_NEXT } from '../../../../helpers/quickStyle';
import Swatches from '../Swatches';
import ToolButton from '../ToolButton';

import type { SketchObject, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

export type TextToolsProps = {
  page: SketchPage;
  /** The words selected: headings, texts, buttons, links. */
  objects: readonly SketchObject[];
  colors: Record<string, string>;
  fonts: readonly string[];
  onChange: (operations: SketchOperation[]) => void;
  /** Its words written in place, on the sketch. */
  onEdit: (nodeId: string) => void;
};

type TextTool = 'smaller' | 'larger' | 'bold' | 'align' | 'edit';

const ALIGN_ICON = {
  start: 'fa-solid fa-align-left',
  center: 'fa-solid fa-align-center',
  end: 'fa-solid fa-align-right'
};

/**
 * Words' own tools, floating with what is selected: their words written in place, their font, size, weight, alignment
 * and colour — the space's fonts and colours — without the inspector.
 */
const TextTools = ({ page, objects, colors, fonts, onChange, onEdit }: TextToolsProps) => {
  const [first] = objects;
  const { size } = sketchTypeOf(first);
  const bold = (first.look.fontWeight ?? (first.kind === 'heading' ? 700 : 400)) >= 600;
  const align = first.look.textAlign ?? 'start';
  const fontOptions = [{ value: '', label: 'Space font' }, ...fonts.map(font => ({ value: font, label: font }))];

  const handleUse = useCallback(
    (tool: TextTool) => {
      switch (tool) {
        case 'smaller':
        case 'larger':
          onChange(
            objects.flatMap(object => {
              const from = sketchTypeOf(object).size;
              const to = nextSize(from, tool === 'larger' ? 1 : -1);

              // The box grows and shrinks with its words: words never left cut by their own box.
              return [
                {
                  op: 'update',
                  pageId: page.id,
                  id: object.id,
                  look: { fontSize: to },
                  box: { height: Math.max(1, Math.round((object.box.height * to) / from)) }
                }
              ];
            })
          );
          break;
        case 'bold':
          onChange(lookOperations(page, objects, { fontWeight: bold ? 400 : 700 }));
          break;
        case 'align':
          onChange(lookOperations(page, objects, { textAlign: TEXT_ALIGN_NEXT[align] }));
          break;
        case 'edit':
          onEdit(first.id);
          break;
      }
    },
    [align, bold, first.id, objects, onChange, onEdit, page]
  );

  const handleFont = useCallback(
    (value: string) => onChange(lookOperations(page, objects, { font: value === '' ? null : value })),
    [objects, onChange, page]
  );

  const handleColor = useCallback(
    (token: string | null) => onChange(lookOperations(page, objects, { color: token })),
    [objects, onChange, page]
  );

  return (
    <>
      {objects.length === 1 && (
        <ToolButton tool="edit" icon="fa-solid fa-pen" label="Write its words here (double click)" onUse={handleUse} />
      )}
      {fonts.length > 0 && (
        <Select size="xs" className="w-28" aria-label="Font" value={first.look.font ?? ''} onChange={handleFont}>
          {fontOptions.map(option => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      )}
      <ToolButton tool="smaller" icon="fa-solid fa-minus" label="Smaller words" onUse={handleUse} />
      <span className="text-ui-fg w-6 text-center text-xs tabular-nums" title="Size of its words">
        {Math.round(size)}
      </span>
      <ToolButton tool="larger" icon="fa-solid fa-plus" label="Larger words" onUse={handleUse} />
      <ToolButton
        tool="bold"
        icon="fa-solid fa-bold"
        label={bold ? 'Regular' : 'Bold'}
        pressed={bold}
        onUse={handleUse}
      />
      <ToolButton tool="align" icon={ALIGN_ICON[align]} label={`Aligned ${align}: change`} onUse={handleUse} />
      <Swatches
        label="Colour of its words"
        icon="fa-solid fa-font"
        colors={colors}
        value={first.look.color}
        onPick={handleColor}
      />
    </>
  );
};

export default TextTools;
