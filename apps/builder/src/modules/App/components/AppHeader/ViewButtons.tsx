import IconGroup from '@plitzi/plitzi-ui/IconGroup';
import BorderBlack from '@plitzi/plitzi-ui/icons/BorderBlack';
import BorderWhite from '@plitzi/plitzi-ui/icons/BorderWhite';
import clsx from 'clsx';
import { use, useCallback } from 'react';

import AppContext from '@pmodules/App/AppContext';

import HeaderMenu from './HeaderMenu';

const DISPLAY_BORDER = ['black', 'white', 'none'] as const;

// Says what the next click does, not only what is on: the three states cycle and the icon alone does not tell.
const BORDER_TITLES: Record<(typeof DISPLAY_BORDER)[number], string> = {
  black: 'Element outlines: dark — click for light outlines',
  white: 'Element outlines: light — click to hide them',
  none: 'Element outlines: hidden — click to show them'
};

/**
 * How the canvas is drawn, in one group as history and the devices are: the elements' outlines (dark, light, none),
 * the layout grid, and the motion — the elements' declared one and the space's own animations — still while editing,
 * played from the start on asking. Drawn as the group's own icons: `IconGroup` keeps only those of its children.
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
      {/* Short of room (below 1400 px), the three in one menu under the canvas's eye. */}
      <HeaderMenu
        id="header-view"
        label="How the canvas is drawn"
        triggerClassName="bg-ui-raised text-ui-fg hover:bg-ui-hover aria-expanded:bg-ui-hover flex h-8 shrink-0 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-sm transition-colors min-[1400px]:hidden"
        trigger={
          <>
            <i className="fa-solid fa-layer-group" />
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
                label: motionPlaying ? 'Motion playing — hold it still' : 'Play the motion',
                icon: 'fa-solid fa-wand-magic-sparkles',
                checked: motionPlaying,
                onSelect: handleMotion
              }
            ]
          }
        ]}
      />
      <IconGroup className="hidden h-8 min-[1400px]:flex" size="md" gap={4}>
        <IconGroup.Icon title={BORDER_TITLES[displayBorderComponents]} cursor="pointer" onClick={handleBorder}>
          {displayBorderComponents === 'none' && <i className="fas fa-border-none" />}
          {displayBorderComponents === 'white' && <BorderWhite />}
          {displayBorderComponents === 'black' && <BorderBlack />}
        </IconGroup.Icon>
        <IconGroup.Icon
          icon="fas fa-table-columns"
          title={displayGrid ? 'Layout grid: shown — click to hide it' : 'Layout grid: hidden — click to show it'}
          aria-pressed={displayGrid}
          active={displayGrid}
          cursor="pointer"
          onClick={handleGrid}
        />
        {/* Its own icon, never play/pause: those are the preview's, and two of them side by side read as one. */}
        <IconGroup.Icon
          icon={clsx('fa-solid fa-wand-magic-sparkles', motionPlaying && 'animate-pulse')}
          title={motionPlaying ? 'Motion: playing — click to hold it still' : 'Motion: still — click to play it'}
          aria-pressed={motionPlaying}
          active={motionPlaying}
          cursor="pointer"
          onClick={handleMotion}
        />
      </IconGroup>
    </>
  );
};

export default ViewButtons;
