import { useCallback } from 'react';

import { lookOperations } from '../../../../helpers/quickStyle';
import Swatches from '../Swatches';
import ToolButton from '../ToolButton';

import type { SketchNode, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

export type FillToolsProps = {
  page: SketchPage;
  /** What is painted: layers, shapes, buttons, fields. */
  nodes: readonly SketchNode[];
  colors: Record<string, string>;
  onChange: (operations: SketchOperation[]) => void;
};

type FillTool = 'rounder' | 'squarer';

/** A ground's own tools, floating with what is selected: its fill from the space's colours, its corners. */
const FillTools = ({ page, nodes, colors, onChange }: FillToolsProps) => {
  const [first] = nodes;
  const radius = first.look.radius ?? 0;

  const handleUse = useCallback(
    (tool: FillTool) =>
      onChange(lookOperations(page, nodes, { radius: Math.max(0, radius + (tool === 'rounder' ? 4 : -4)) })),
    [nodes, onChange, page, radius]
  );

  const handleFill = useCallback(
    (token: string | null) => onChange(lookOperations(page, nodes, { fill: token })),
    [nodes, onChange, page]
  );

  return (
    <>
      <Swatches label="Fill" icon="fa-solid fa-fill-drip" colors={colors} value={first.look.fill} onPick={handleFill} />
      <ToolButton tool="squarer" icon="fa-regular fa-square" label="Less rounded corners" onUse={handleUse} />
      <span className="text-ui-fg w-5 text-center text-xs tabular-nums" title="Corners">
        {radius}
      </span>
      <ToolButton tool="rounder" icon="fa-regular fa-circle" label="More rounded corners" onUse={handleUse} />
    </>
  );
};

export default FillTools;
