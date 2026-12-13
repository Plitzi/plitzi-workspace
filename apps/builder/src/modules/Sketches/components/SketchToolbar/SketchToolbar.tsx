import Button from '@plitzi/plitzi-ui/Button';

import AddObjectButton from './components/AddObjectButton';
import { KIND_TOOLS, STRESS_COUNT } from '../../helpers/kinds';

import type { FrameReading } from '../../hooks/useFrameMeter';
import type { SketchObjectKind } from '../../model';

export type SketchToolbarProps = {
  /** A page is selected: objects are added to it. */
  canAdd: boolean;
  onAdd: (kind: SketchObjectKind) => void;
  onAddPage: () => void;
  onCopyPage: () => void;
  onStress: () => void;
  objectCount: number;
  reading: FrameReading | undefined;
};

/**
 * The sketch's own commands, floating over it: what to add — and what the last drag measured. Its zoom and undo are the
 * header's.
 */
const SketchToolbar = ({
  canAdd,
  onAdd,
  onAddPage,
  onCopyPage,
  onStress,
  objectCount,
  reading
}: SketchToolbarProps) => (
  <div
    role="toolbar"
    aria-label="Sketch"
    className="border-ui-line bg-ui-panel absolute top-3 left-3 flex max-w-[calc(100%-24px)] flex-wrap items-center gap-2 rounded-lg border px-2 py-1.5 shadow-md"
  >
    <div className="flex items-center gap-1">
      {KIND_TOOLS.map(tool => (
        <AddObjectButton
          key={tool.kind}
          kind={tool.kind}
          icon={tool.icon}
          label={tool.label}
          disabled={!canAdd}
          onAdd={onAdd}
        />
      ))}
    </div>
    <div className="flex items-center gap-1">
      <Button size="xs" intent="secondary" onClick={onAddPage}>
        New page
      </Button>
      <Button size="xs" intent="secondary" disabled={!canAdd} onClick={onCopyPage}>
        Copy page
      </Button>
      <Button
        size="xs"
        intent="secondary"
        disabled={!canAdd}
        title="Add 200 objects to measure the editor"
        onClick={onStress}
      >
        {`Fill with ${String(STRESS_COUNT)}`}
      </Button>
    </div>
    <span className="text-ui-fg-subtle text-xs tabular-nums" aria-live="polite">
      {`${String(objectCount)} objects`}
      {reading && ` · last drag ${String(reading.fps)} fps, slowest frame ${String(reading.worstMs)} ms`}
    </span>
  </div>
);

export default SketchToolbar;
