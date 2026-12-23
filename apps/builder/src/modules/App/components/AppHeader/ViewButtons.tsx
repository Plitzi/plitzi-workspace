import clsx from 'clsx';
import { use, useCallback } from 'react';

import AppContext from '@pmodules/App/AppContext';

import HeaderMenu from './HeaderMenu';
import ToolGroup, { ToolButton } from '../ToolGroup';

/**
 * Canvas view, in one group as history and the devices are: the elements' outlines, the layout grid, and the motion — the elements' declared one and the space's own animations — still while editing,
 * played from the start on asking.
 */
const ViewButtons = () => {
  const {
    displayBorderComponents,
    setDisplayBorderComponents,
    displayGrid,
    setDisplayGrid,
    motionPlaying,
    setMotionPlaying,
    replayMotion
  } = use(AppContext);

  const handleBorder = useCallback(() => setDisplayBorderComponents(shown => !shown), [setDisplayBorderComponents]);
  const handleGrid = useCallback(() => setDisplayGrid(shown => !shown), [setDisplayGrid]);
  const handleMotion = useCallback(() => {
    if (motionPlaying) {
      setMotionPlaying(false);

      return;
    }

    replayMotion();
  }, [motionPlaying, replayMotion, setMotionPlaying]);

  return (
    <>
      {/* Below 1920 px, the three in one menu: icons alone, nobody could tell them apart. */}
      <HeaderMenu
        id="header-view"
        label="Canvas view"
        triggerClassName="bg-ui-raised text-ui-fg hover:bg-ui-hover aria-expanded:bg-ui-hover flex h-8 shrink-0 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-sm transition-colors min-[1920px]:hidden"
        trigger={
          <>
            <i className="fa-solid fa-border-all" />
            <span className="max-[1439px]:hidden">View</span>
            <i className="fa-solid fa-chevron-down text-[9px] opacity-60 max-[1279px]:hidden" />
          </>
        }
        sections={[
          {
            items: [
              {
                id: 'header-view-outlines',
                label: 'Element outlines',
                icon: 'fas fa-border-none',
                checked: displayBorderComponents,
                onSelect: handleBorder
              },
              {
                id: 'header-view-grid',
                label: 'Layout grid',
                icon: 'fas fa-table-columns',
                checked: displayGrid,
                onSelect: handleGrid
              },
              {
                id: 'header-view-motion',
                label: motionPlaying ? 'Stop the motion' : 'Play the motion',
                icon: 'fa-solid fa-film',
                checked: motionPlaying,
                onSelect: handleMotion
              }
            ]
          }
        ]}
      />
      <ToolGroup label="Canvas view" className="hidden min-[1920px]:flex">
        <ToolButton
          icon="fas fa-border-none"
          title={
            displayBorderComponents
              ? 'Element outlines: shown. Click to hide them'
              : 'Element outlines: hidden. Click to show them'
          }
          active={displayBorderComponents}
          onClick={handleBorder}
        />
        <ToolButton
          icon="fas fa-table-columns"
          title={displayGrid ? 'Layout grid: shown. Click to hide it' : 'Layout grid: hidden. Click to show it'}
          active={displayGrid}
          onClick={handleGrid}
        />
        {/* Never play/pause, the preview's, nor the agent's wand: two of one side by side read as one. */}
        <ToolButton
          icon={clsx('fa-solid fa-film', motionPlaying && 'motion-safe:animate-pulse')}
          title={motionPlaying ? 'Motion: playing — click to hold it still' : 'Motion: still — click to play it'}
          active={motionPlaying}
          onClick={handleMotion}
        />
      </ToolGroup>
    </>
  );
};

export default ViewButtons;
