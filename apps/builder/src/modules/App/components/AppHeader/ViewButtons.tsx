import BorderBlack from '@plitzi/plitzi-ui/icons/BorderBlack';
import BorderWhite from '@plitzi/plitzi-ui/icons/BorderWhite';
import clsx from 'clsx';
import { use, useCallback } from 'react';

import AppContext from '@pmodules/App/AppContext';

import HeaderMenu from './HeaderMenu';
import ToolGroup, { ToolButton } from '../ToolGroup';

const DISPLAY_BORDER = ['black', 'white', 'none'] as const;

// Says what the next click does, not only what is on: the three states cycle and the icon alone does not tell.
const BORDER_TITLES: Record<(typeof DISPLAY_BORDER)[number], string> = {
  black: 'Element outlines: dark. Click for light ones',
  white: 'Element outlines: light. Click to hide them',
  none: 'Element outlines: hidden. Click to show them'
};

/**
 * Canvas view, in one group as history and the devices are: the elements' outlines (dark, light, none),
 * the layout grid, and the motion — the elements' declared one and the space's own animations — still while editing,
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

  const handleBorder = useCallback(() => {
    const next = DISPLAY_BORDER[DISPLAY_BORDER.indexOf(displayBorderComponents) + 1] ?? 'black';
    setDisplayBorderComponents(next);
  }, [displayBorderComponents, setDisplayBorderComponents]);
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
            <span className="max-[1279px]:hidden">View</span>
            <i className="fa-solid fa-chevron-down text-[9px] opacity-60 max-[1279px]:hidden" />
          </>
        }
        sections={[
          {
            label: 'Element outlines',
            items: (
              [
                ['black', 'Dark'],
                ['white', 'Light'],
                ['none', 'Hidden']
              ] as const
            ).map(([border, label]) => ({
              id: `header-view-border-${border}`,
              label,
              checked: displayBorderComponents === border,
              onSelect: () => setDisplayBorderComponents(border)
            }))
          },
          {
            items: [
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
        <ToolButton title={BORDER_TITLES[displayBorderComponents]} onClick={handleBorder}>
          {displayBorderComponents === 'none' && <i className="fas fa-border-none" />}
          {displayBorderComponents === 'white' && <BorderWhite className="size-4" />}
          {displayBorderComponents === 'black' && <BorderBlack className="size-4" />}
        </ToolButton>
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
