import { useCallback } from 'react';

import { SKETCH_PAGE_SIZES } from '@plitzi/sdk-authoring';

import { duplicatePage } from '../../../../helpers/commands';
import { UNDO_KEYS } from '../../../../helpers/keys';
import { SKETCH_UI, keepFromPage } from '../../../../helpers/pointer';
import { takeOf } from '../../../../helpers/variations';
import ToolButton from '../ToolButton';

import type { SketchVariation } from '../../../../helpers/variations';
import type { SketchOperation, SketchPage, SketchPageWidth } from '@plitzi/sdk-shared/sketch';

export type PageToolsProps = {
  page: SketchPage;
  zoom: number;
  onChange: (operations: SketchOperation[]) => unknown;
  onSelect: (pageId: string, nodeIds: readonly string[], additive: boolean) => void;
  onPlay: (pageId: string) => void;
  /** The page chosen to be made a page of the space. */
  onConvert: (pageId: string) => void;
  /** The page deleted — asked first when comment threads are on it. */
  onDelete: () => void;
  /** Another take: a copy beside it. */
  onVary: (variation: SketchVariation) => string | undefined;
};

type PageTool =
  | SketchPageWidth
  | 'wireframe'
  | 'hand-drawn'
  | 'duplicate'
  | `vary-${SketchVariation}`
  | 'play'
  | 'convert'
  | 'delete';

const Divider = () => <span aria-hidden className="bg-ui-line mx-0.5 h-4 w-px" />;

/**
 * A page's own tools, floating over it when it is selected, as a design tool's frame has them: its width (desktop,
 * tablet, phone), a design or a draft (wireframe, hand-drawn), a copy of it, another take beside it (another colour, mirrored), play it,
 * make it a page of the space, delete it — drawn at the screen's size whatever the zoom, above its title.
 */
const PageTools = ({ page, zoom, onChange, onSelect, onPlay, onConvert, onDelete, onVary }: PageToolsProps) => {
  const handleUse = useCallback(
    (tool: PageTool) => {
      switch (tool) {
        case 'desktop':
        case 'tablet':
        case 'phone':
          if (tool !== page.breakpoint) {
            onChange([{ op: 'updatePage', pageId: page.id, breakpoint: tool, width: SKETCH_PAGE_SIZES[tool].width }]);
          }

          break;
        case 'wireframe':
        case 'hand-drawn':
          // The same layers and objects, drawn the other way: its structure in greys or pencil — pressed again, its design.
          onChange([{ op: 'updatePage', pageId: page.id, fidelity: page.fidelity === tool ? 'design' : tool }]);
          break;
        case 'duplicate': {
          const copy = duplicatePage(page);
          onChange(copy.operations);
          onSelect(copy.id, [], false);
          break;
        }

        case 'vary-colour':
          onVary('colour');
          break;
        case 'vary-mirrored':
          onVary('mirrored');
          break;
        case 'vary-widths':
          onVary('widths');
          break;
        case 'play':
          onPlay(page.id);
          break;
        case 'convert':
          onConvert(page.id);
          break;
        case 'delete':
          onDelete();
          break;
      }
    },
    [onChange, onConvert, onDelete, onPlay, onSelect, onVary, page]
  );

  return (
    <div
      {...SKETCH_UI}
      role="toolbar"
      aria-label={`Page ${page.title}`}
      className="border-ui-line bg-ui-panel absolute flex w-max items-center gap-0.5 rounded-lg border p-0.5 shadow-md"
      style={{
        left: 0,
        top: 0,
        // Above the page's title, at the screen's size.
        transform: `translateY(calc(-100% - ${String(36 / zoom)}px)) scale(${String(1 / zoom)})`,
        transformOrigin: 'bottom left',
        zIndex: 2147483000
      }}
      onPointerDown={keepFromPage}
    >
      <ToolButton<PageTool>
        tool="desktop"
        icon="fa-solid fa-desktop"
        label="Desktop width"
        pressed={page.breakpoint === 'desktop'}
        onUse={handleUse}
      />
      <ToolButton<PageTool>
        tool="tablet"
        icon="fa-solid fa-tablet-screen-button"
        label="Tablet width"
        pressed={page.breakpoint === 'tablet'}
        onUse={handleUse}
      />
      <ToolButton<PageTool>
        tool="phone"
        icon="fa-solid fa-mobile-screen-button"
        label="Phone width"
        pressed={page.breakpoint === 'phone'}
        onUse={handleUse}
      />
      <Divider />
      <ToolButton<PageTool>
        tool="wireframe"
        icon="fa-solid fa-pen-ruler"
        label={
          page.fidelity === 'wireframe'
            ? 'Show the wireframe as a design'
            : 'Show it as a wireframe: only its structure, in greys'
        }
        pressed={page.fidelity === 'wireframe'}
        onUse={handleUse}
      />
      <ToolButton<PageTool>
        tool="hand-drawn"
        icon="fa-solid fa-pencil"
        label={
          page.fidelity === 'hand-drawn'
            ? 'Show the hand-drawn page as a design'
            : 'Show it hand-drawn: only its structure, in pencil'
        }
        pressed={page.fidelity === 'hand-drawn'}
        onUse={handleUse}
      />
      <Divider />
      <ToolButton<PageTool> tool="duplicate" icon="fa-regular fa-clone" label="Duplicate the page" onUse={handleUse} />
      <ToolButton<PageTool>
        tool="vary-colour"
        icon={takeOf('colour').icon}
        label="Make a copy beside it with another main colour"
        onUse={handleUse}
      />
      <ToolButton<PageTool>
        tool="vary-mirrored"
        icon={takeOf('mirrored').icon}
        label="Make a mirrored copy beside it"
        onUse={handleUse}
      />
      {page.breakpoint !== 'phone' && (
        <ToolButton<PageTool>
          tool="vary-widths"
          icon={takeOf('widths').icon}
          label="Make tablet and phone copies beside it, laid out for each width"
          onUse={handleUse}
        />
      )}
      <Divider />
      <ToolButton<PageTool> tool="play" icon="fa-solid fa-play" label="Play from this page" onUse={handleUse} />
      <ToolButton<PageTool>
        tool="convert"
        icon="fa-solid fa-right-to-bracket"
        label="Add to the space, as a page or a component"
        text="Into the space"
        onUse={handleUse}
      />
      <Divider />
      <ToolButton<PageTool>
        tool="delete"
        icon="fa-regular fa-trash-can"
        label={`Delete the page. ${UNDO_KEYS} brings it back`}
        danger
        onUse={handleUse}
      />
    </div>
  );
};

export default PageTools;
