import { useCallback } from 'react';

import { SKETCH_UI, keepFromPage } from '../../../../helpers/pointer';
import ToolButton from '../ToolButton';

import type { GroupAlign } from '../../../../helpers/group';

export type GroupToolsProps = {
  /** What is selected, said: "3 pages and 2 notes". */
  said: string;
  zoom: number;
  onAlign: (align: GroupAlign) => void;
  onDelete: () => void;
};

type GroupTool = GroupAlign | 'delete';

const Divider = () => <span aria-hidden className="bg-ui-line mx-0.5 h-4 w-px" />;

/**
 * The tools of several things selected at once, floating over them: lined up by an edge or a middle, or deleted
 * together — drawn at the screen's size whatever the zoom.
 */
const GroupTools = ({ said, zoom, onAlign, onDelete }: GroupToolsProps) => {
  const handleUse = useCallback(
    (tool: GroupTool) => {
      if (tool === 'delete') {
        onDelete();
      } else {
        onAlign(tool);
      }
    },
    [onAlign, onDelete]
  );

  return (
    <div
      {...SKETCH_UI}
      role="toolbar"
      aria-label={`${said} selected`}
      className="border-ui-line bg-ui-panel absolute flex w-max items-center gap-0.5 rounded-lg border p-0.5 shadow-md"
      style={{
        left: 0,
        top: 0,
        // Above the pages' titles, at the screen's size.
        transform: `translateY(calc(-100% - ${String(36 / zoom)}px)) scale(${String(1 / zoom)})`,
        transformOrigin: 'bottom left',
        zIndex: 2147483000
      }}
      onPointerDown={keepFromPage}
    >
      <span className="text-ui-fg-muted px-1.5 text-xs whitespace-nowrap">{said}</span>
      <Divider />
      <ToolButton<GroupTool>
        tool="left"
        icon="fa-solid fa-align-left"
        label="Line up their left edges"
        onUse={handleUse}
      />
      <ToolButton<GroupTool>
        tool="center"
        icon="fa-solid fa-align-center"
        label="Line up their centres"
        onUse={handleUse}
      />
      <ToolButton<GroupTool>
        tool="right"
        icon="fa-solid fa-align-right"
        label="Line up their right edges"
        onUse={handleUse}
      />
      <ToolButton<GroupTool>
        tool="top"
        icon="fa-solid fa-arrows-up-to-line"
        label="Line up their tops"
        onUse={handleUse}
      />
      <ToolButton<GroupTool>
        tool="middle"
        icon="fa-solid fa-grip-lines"
        label="Line up their middles"
        onUse={handleUse}
      />
      <ToolButton<GroupTool>
        tool="bottom"
        icon="fa-solid fa-arrows-down-to-line"
        label="Line up their bottoms"
        onUse={handleUse}
      />
      <Divider />
      <ToolButton<GroupTool>
        tool="delete"
        icon="fa-regular fa-trash-can"
        label="Delete them all (⌫) — ⌘Z brings them back"
        danger
        onUse={handleUse}
      />
    </div>
  );
};

export default GroupTools;
