import Variable from '@plitzi/plitzi-ui/icons/Variable';
import Sidebar from '@plitzi/plitzi-ui/Sidebar';

import { StyleAdvanceEditor } from '@plitzi/sdk-style/builder';
import Branches, { BRANCHES_PANEL_ID, BranchMark, NotOnBranch } from '@pmodules/Branches';
import BuilderElementTools from '@pmodules/Builder/components/BuilderElementTools';
import BuilderTree from '@pmodules/Builder/components/BuilderTree';
import { ELEMENT_TOOLS_PANEL_ID } from '@pmodules/Builder/panel';
import Comments, { COMMENTS_PANEL_ID } from '@pmodules/Comments';
import { LockNotice } from '@pmodules/DesignSystem';
import Elements from '@pmodules/Elements';
import Flags from '@pmodules/Flags';
import Fonts from '@pmodules/Fonts';
import History, { ACTIVITY_PANEL_ID } from '@pmodules/History';
import Keyframes from '@pmodules/Keyframes';
import Resources from '@pmodules/Resources';
import Reviews, { REVIEWS_PANEL_ID } from '@pmodules/Reviews';
import StateManager from '@pmodules/StateManager/StateManager';
import Usages from '@pmodules/Usages';
import Variables from '@pmodules/Variables';

import AppDirectory from '../components/AppDirectory';
import PanelSections from '../components/PanelSections';

import type { PanelSection } from '../components/PanelSections';
import type { PopupInstance, PopupSettings } from '@plitzi/plitzi-ui/components';
import type { ReactNode } from 'react';

/**
 * The entries of the sidebar that REPLACE the canvas instead of opening beside it. `AppContainer` draws them; here they
 * are only an icon, and alone on the side while open.
 */
export const FULL_VIEW_IDS = ['map', 'sketches', 'tests', 'server', 'handover', 'settings'] as const;

export type FullViewId = (typeof FULL_VIEW_IDS)[number];

export const isFullViewId = (id: string | undefined): id is FullViewId =>
  FULL_VIEW_IDS.some(fullViewId => fullViewId === id);

type PanelOptions = {
  icon: PopupSettings['icon'];
  title: string;
  component: ReactNode;
  width?: number;
  size?: PopupInstance['size'];
  allowFloatingSide?: boolean;
};

const panel = (id: string, position: number, activeIds: string[], options: PanelOptions): PopupInstance => {
  const { icon, title, component, width = 350, size, allowFloatingSide = true } = options;

  return {
    id,
    component,
    active: activeIds.includes(id),
    placementSettings: { left: { position, minSize: 200 } },
    ...(size ? { size } : {}),
    settings: {
      icon,
      title,
      width,
      allowLeftSide: true,
      allowRightSide: false,
      allowFloatingSide,
      allowClose: false,
      resizeHandles: ['se']
    }
  };
};

/**
 * A panel of the right-hand sidebar, beside the selected element's tools: there by default, and movable to the left or
 * floating like any other.
 */
const rightPanel = (id: string, position: number, activeIds: string[], options: PanelOptions): PopupInstance => {
  const { icon, title, component, width = 350 } = options;

  return {
    id,
    component,
    active: activeIds.includes(id),
    placementSettings: { right: { position, minSize: 200 } },
    settings: {
      icon,
      title,
      width,
      allowLeftSide: true,
      allowRightSide: true,
      allowFloatingSide: true,
      allowClose: false,
      resizeHandles: ['se']
    }
  };
};

const fullView = (
  id: FullViewId,
  position: number,
  activeIds: string[],
  icon: string,
  title: string
): PopupInstance => ({
  id,
  component: undefined,
  active: activeIds.includes(id),
  placementSettings: { left: { position, multi: false } },
  settings: {
    // Marked, as every panel's, while the branch worked on changes what it holds (the server's code, the settings).
    icon: (
      <BranchMark panel={id}>
        <i className={icon} aria-hidden />
      </BranchMark>
    ),
    title,
    width: 350,
    allowLeftSide: true,
    allowRightSide: false,
    allowFloatingSide: false,
    allowClose: false,
    resizeHandles: ['se']
  }
});

// Values that change by environment, and the switches that do: both read by the same rules and bindings.
const DATA_SECTIONS: [PanelSection, ...PanelSection[]] = [
  { id: 'variables', label: 'Variables', content: <Variables /> },
  {
    id: 'flags',
    label: 'Feature Flags',
    content: (
      <NotOnBranch what="The feature flags">
        <Flags />
      </NotOnBranch>
    )
  }
];

const ASSET_SECTIONS: [PanelSection, ...PanelSection[]] = [
  {
    id: 'files',
    label: 'Files',
    content: (
      <NotOnBranch what="The space's files">
        <Resources />
      </NotOnBranch>
    )
  },
  { id: 'fonts', label: 'Fonts', content: <Fonts /> },
  // An animation's steps, global to the space: kept in its settings' CSS, the draft's — locked on a branch.
  {
    id: 'keyframes',
    label: 'Animations',
    content: (
      <NotOnBranch what="The keyframes">
        <Keyframes />
      </NotOnBranch>
    )
  }
];

/**
 * What each panel is for, as a space permission: a role that does not allow it is not offered the panel —
 * Layers, Usages and Pages read the space, so whoever may view it has them.
 */
const PANEL_NEEDS: Partial<Record<string, string>> = {
  elements: 'spaceUpdate',
  variables: 'spaceUpdate',
  assets: 'spaceContent',
  advanceStyle: 'spaceUpdate',
  // Sketching changes nothing of the space, but what it is for is changing it: whoever may design it.
  sketches: 'spaceUpdate',
  stateManager: 'spaceUpdate',
  // Writing what the space must do is editing it: a test is part of its document.
  tests: 'spaceUpdate',
  // Its data is the content's; the rest of it says what each section needs (ContainerServer).
  server: 'spaceContent',
  // Handing a project over is the team's: whoever designs it.
  handover: 'spaceUpdate',
  settings: 'spaceManage'
};

export const getPopups = ({
  activeIds = [],
  activeIdsRight = [],
  may = () => true
}: {
  activeIds?: string[];
  /** The right-hand sidebar's panels open as the person left them. */
  activeIdsRight?: string[];
  /** Whether the person's role allows a space permission (`useSpaceAccess`); everything, when not said. */
  may?: (permission: string) => boolean;
}): {
  left: PopupInstance[];
  right: PopupInstance[];
  floating: PopupInstance[];
} => {
  const left: PopupInstance[] = [
    panel('elements', 0, activeIds, {
      icon: (
        <BranchMark panel="elements">
          <i className="fa-solid fa-plus" aria-hidden />
        </BranchMark>
      ),
      title: 'Elements',
      component: <Elements />
    }),
    panel('pages', 1, activeIds, {
      icon: (
        <BranchMark panel="pages">
          <i className="fas fa-file" aria-hidden />
        </BranchMark>
      ),
      title: 'Pages',
      component: <AppDirectory />,
      allowFloatingSide: false
    }),
    // The space as a map — its pages, what they run, what runs alone and what it all reaches: beside Pages, in place of
    // the canvas.
    fullView('map', 2, activeIds, 'fa-solid fa-map', 'Map'),
    // Ideas tried on a free surface before any of them is the space's: beside the map, in place of the canvas.
    fullView('sketches', 3, activeIds, 'fa-solid fa-pen-ruler', 'Sketches'),
    panel('variables', 4, activeIds, {
      icon: (
        <Sidebar.Icon className="p-1.5" title="Variables and Feature Flags">
          <BranchMark panel="variables">
            <Variable />
          </BranchMark>
        </Sidebar.Icon>
      ),
      title: 'Variables',
      component: (
        <PanelSections name="variables" sections={DATA_SECTIONS} notice={<LockNotice what="variables and flags" />} />
      )
    }),
    panel('assets', 5, activeIds, {
      icon: (
        <BranchMark panel="assets">
          <i className="fa-solid fa-image" aria-hidden />
        </BranchMark>
      ),
      title: 'Assets',
      // The files are the content's; the fonts, the design's.
      component: (
        <PanelSections
          name="assets"
          sections={may('spaceUpdate') ? ASSET_SECTIONS : [ASSET_SECTIONS[0]]}
          notice={<LockNotice what="fonts" />}
        />
      )
    }),
    panel('layerManager', 6, activeIds, {
      icon: (
        <BranchMark panel="layerManager">
          <i className="fa-solid fa-layer-group" aria-hidden />
        </BranchMark>
      ),
      title: 'Layers',
      component: <BuilderTree />
    }),
    panel('usages', 7, activeIds, {
      icon: 'fa-solid fa-arrows-to-dot',
      title: 'Usages',
      component: <Usages />
    }),
    // The space's custom CSS is one of its settings: the draft's, which a branch never carries — locked on one, as the
    // settings are, rather than edited where the person would think it stays in the branch.
    panel('advanceStyle', 8, activeIds, {
      icon: 'fa-solid fa-code',
      title: 'Advanced style',
      component: (
        <NotOnBranch what="The custom CSS">
          <StyleAdvanceEditor />
        </NotOnBranch>
      ),
      size: 'custom'
    }),
    panel('stateManager', 9, activeIds, {
      // The page seen as a case: its state, its visitor, its address — a scenario played, never saved.
      icon: 'fa-solid fa-masks-theater',
      title: 'State Manager',
      component: <StateManager />,
      size: 'custom'
    }),
    fullView('tests', 10, activeIds, 'fa-solid fa-vial', 'Tests'),
    fullView('server', 11, activeIds, 'fa-solid fa-server', 'Server'),
    fullView('handover', 12, activeIds, 'fa-solid fa-handshake', 'Handover'),
    fullView('settings', 13, activeIds, 'fas fa-cog', 'Settings')
  ].filter(popup => {
    const need = PANEL_NEEDS[popup.id];

    return need === undefined || may(need);
  });

  // Who changed what, what went out and what failed: read by whoever may view the space.
  const right: PopupInstance[] = [
    rightPanel(ACTIVITY_PANEL_ID, 1, activeIdsRight, {
      icon: 'fa-solid fa-clock-rotate-left',
      title: 'Activity',
      component: <History />
    }),
    // What the team says about the design, pinned to its elements: written and read by whoever may view the space.
    rightPanel(COMMENTS_PANEL_ID, 2, activeIdsRight, {
      icon: 'fa-regular fa-comment',
      title: 'Comments',
      component: <Comments />
    }),
    // Versions put to review before they are published: asked by who designs, decided by who may publish.
    rightPanel(REVIEWS_PANEL_ID, 3, activeIdsRight, {
      icon: 'fa-solid fa-clipboard-check',
      title: 'Reviews',
      component: <Reviews />
    }),
    // Copies of the draft worked on apart, reviewed and merged.
    rightPanel(BRANCHES_PANEL_ID, 4, activeIdsRight, {
      icon: 'fa-solid fa-code-branch',
      title: 'Branches',
      component: <Branches />
    }),
    // The selected element's tools: open as the person left it, as every other panel; an element's settings open it.
    rightPanel(ELEMENT_TOOLS_PANEL_ID, 5, activeIdsRight, {
      // Marked, as the left panels are, while the branch changes a class or a global or id style: they are edited here.
      icon: (
        <BranchMark panel={ELEMENT_TOOLS_PANEL_ID}>
          <i className="fa-solid fa-sliders" aria-hidden />
        </BranchMark>
      ),
      title: 'Tools',
      component: <BuilderElementTools />
    })
  ];

  return { left, right, floating: [] };
};
