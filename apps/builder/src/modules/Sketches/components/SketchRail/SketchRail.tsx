import { Fragment, useCallback } from 'react';

import RailButton from './components/RailButton';
import { TOOL_GROUPS } from '../../helpers/tools';

import type { SketchTool } from '../../helpers/tools';

export type SketchRailProps = {
  tool: SketchTool;
  onTool: (tool: SketchTool) => void;
  canGroup: boolean;
  onGroup: () => void;
  showLinks: boolean;
  onToggleLinks: () => void;
  layersOpen: boolean;
  onToggleLayers: () => void;
  /** Lays the sketch out in rows, nothing on anything. */
  onTidy: () => void;
};

type Toggle = 'group' | 'links' | 'layers' | 'tidy';

const Divider = () => <hr aria-hidden className="border-ui-line-strong my-1.5 w-6 border-t" />;

/**
 * The sketch's tools down its left edge, centred, as Pizarra keeps them: select and the hand, then what is put down
 * where it is clicked — a page, a note, each kind of object on a page — then grouping, the links and the layers.
 */
const SketchRail = ({
  tool,
  onTool,
  canGroup,
  onGroup,
  showLinks,
  onToggleLinks,
  layersOpen,
  onToggleLayers,
  onTidy
}: SketchRailProps) => {
  const handleToggle = useCallback(
    (which: Toggle) => {
      if (which === 'group') {
        onGroup();
      } else if (which === 'links') {
        onToggleLinks();
      } else if (which === 'tidy') {
        onTidy();
      } else {
        onToggleLayers();
      }
    },
    [onGroup, onTidy, onToggleLayers, onToggleLinks]
  );

  return (
    <div
      role="toolbar"
      aria-label="Sketch tools"
      aria-orientation="vertical"
      className="border-ui-line bg-ui-panel absolute top-1/2 left-3 z-20 flex max-h-[calc(100%-24px)] -translate-y-1/2 flex-col items-center gap-0.5 overflow-y-auto rounded-xl border p-1 shadow-md"
    >
      {TOOL_GROUPS.map((group, index) => (
        <Fragment key={group[0].tool}>
          {index > 0 && <Divider />}
          {group.map(entry => (
            <RailButton
              key={entry.tool}
              value={entry.tool}
              icon={entry.icon}
              label={entry.label}
              shortcut={entry.key}
              pressed={tool === entry.tool}
              onPress={onTool}
            />
          ))}
        </Fragment>
      ))}
      <Divider />
      <RailButton<Toggle>
        value="group"
        icon="fa-regular fa-object-group"
        label="Make a layer of what is selected"
        shortcut="⌘G"
        disabled={!canGroup}
        onPress={handleToggle}
      />
      <RailButton<Toggle>
        value="links"
        icon="fa-solid fa-diagram-project"
        label="Show where each link goes"
        pressed={showLinks}
        onPress={handleToggle}
      />
      <RailButton<Toggle>
        value="layers"
        icon="fa-solid fa-layer-group"
        label="The page's layers"
        pressed={layersOpen}
        onPress={handleToggle}
      />
      <RailButton<Toggle>
        value="tidy"
        icon="fa-solid fa-table-cells-large"
        label="Tidy up: the sketch in rows, nothing on anything (⌘Z undoes it)"
        onPress={handleToggle}
      />
    </div>
  );
};

export default SketchRail;
