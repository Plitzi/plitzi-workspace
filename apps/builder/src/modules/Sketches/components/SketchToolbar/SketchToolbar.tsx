import Button from '@plitzi/plitzi-ui/Button';
import IconGroup from '@plitzi/plitzi-ui/IconGroup';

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
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
  objectCount: number;
  reading: FrameReading | undefined;
};

/** The sketch's commands, floating over it: what to add, undo, the zoom — and what the last drag measured. */
const SketchToolbar = ({
  canAdd,
  onAdd,
  onAddPage,
  onCopyPage,
  onStress,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  zoom,
  onZoomIn,
  onZoomOut,
  onFit,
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
    <IconGroup size="md" gap={4}>
      <IconGroup.Icon
        icon="fa-solid fa-rotate-left"
        title="Undo"
        cursor="pointer"
        disabled={!canUndo}
        onClick={onUndo}
      />
      <IconGroup.Icon
        icon="fa-solid fa-rotate-right"
        title="Redo"
        cursor="pointer"
        disabled={!canRedo}
        onClick={onRedo}
      />
      <IconGroup.Separator />
      <IconGroup.Icon icon="fa-solid fa-magnifying-glass-minus" title="Zoom out" cursor="pointer" onClick={onZoomOut} />
      <IconGroup.Icon icon="fa-solid fa-magnifying-glass-plus" title="Zoom in" cursor="pointer" onClick={onZoomIn} />
      <IconGroup.Icon icon="fa-solid fa-expand" title="Show everything" cursor="pointer" onClick={onFit} />
    </IconGroup>
    <span className="text-ui-fg-muted text-xs tabular-nums">{`${String(Math.round(zoom * 100))}%`}</span>
    <span className="text-ui-fg-subtle text-xs tabular-nums" aria-live="polite">
      {`${String(objectCount)} objects`}
      {reading && ` · last drag ${String(reading.fps)} fps, slowest frame ${String(reading.worstMs)} ms`}
    </span>
  </div>
);

export default SketchToolbar;
