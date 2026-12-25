import { StyleAdvanceEditor } from '@plitzi/sdk-style/builder';
import Branches, { BranchMark, NotOnBranch } from '@pmodules/Branches';
import BuilderElementTools from '@pmodules/Builder/components/BuilderElementTools';
import BuilderTree from '@pmodules/Builder/components/BuilderTree';
import Comments from '@pmodules/Comments';
import { LockNotice } from '@pmodules/DesignSystem';
import Elements from '@pmodules/Elements';
import Flags from '@pmodules/Flags';
import Fonts from '@pmodules/Fonts';
import History from '@pmodules/History';
import Keyframes from '@pmodules/Keyframes';
import Resources from '@pmodules/Resources';
import Reviews from '@pmodules/Reviews';
import StateManager from '@pmodules/StateManager/StateManager';
import Usages from '@pmodules/Usages';
import Variables from '@pmodules/Variables';

import AppDirectory from '../components/AppDirectory';
import PanelSections from '../components/PanelSections';
import { isFullViewId, PANEL_IDS, PANELS } from '../panels';

import type { PanelSection } from '../components/PanelSections';
import type { PanelId, SidePanelId } from '../panels';
import type { PopupInstance } from '@plitzi/plitzi-ui/components';
import type { ReactNode } from 'react';

/** Whether the person's role allows a space permission (`useSpaceAccess`). */
type May = (permission: string) => boolean;

// Values that change by environment, and the switches that do: both read by the same rules and bindings.
const DATA_SECTIONS: [PanelSection, ...PanelSection[]] = [
  { id: 'variables', label: 'Variables', icon: 'fa-solid fa-code', content: <Variables /> },
  {
    id: 'flags',
    label: 'Feature flags',
    icon: 'fa-solid fa-flag',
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
    icon: 'fa-regular fa-folder',
    content: (
      <NotOnBranch what="The space's files">
        <Resources />
      </NotOnBranch>
    )
  },
  { id: 'fonts', label: 'Fonts', icon: 'fa-solid fa-font', content: <Fonts /> },
  // An animation's steps, global to the space: kept in its style, carried by a branch as the fonts are.
  { id: 'keyframes', label: 'Animations', icon: 'fa-solid fa-film', content: <Keyframes /> }
];

/** What each panel beside the page draws; the whole views are drawn where the canvas is (`AppContainer`). */
const CONTENT: Readonly<Record<SidePanelId, (may: May) => ReactNode>> = {
  elements: () => <Elements />,
  layerManager: () => <BuilderTree />,
  pages: () => <AppDirectory />,
  // The files are the content's; the fonts, the design's.
  assets: may => (
    <PanelSections
      name="assets"
      sections={may('spaceUpdate') ? ASSET_SECTIONS : [ASSET_SECTIONS[0]]}
      notice={<LockNotice what="fonts" />}
    />
  ),
  variables: () => (
    <PanelSections name="variables" sections={DATA_SECTIONS} notice={<LockNotice what="variables and flags" />} />
  ),
  // The space's custom CSS is one of its settings: the draft's, which a branch never carries — locked on one, as the
  // settings are, rather than edited where the person would think it stays in the branch.
  advanceStyle: () => (
    <NotOnBranch what="The custom CSS">
      <StyleAdvanceEditor />
    </NotOnBranch>
  ),
  stateManager: () => <StateManager />,
  usages: () => <Usages />,
  'element-tools': () => <BuilderElementTools />,
  comments: () => <Comments />,
  reviews: () => <Reviews />,
  branches: () => <Branches />,
  activity: () => <History />
};

/** A panel as the sidebars take it. One of the right is there by default, and movable to the left; none the other way. */
const popupOf = (id: PanelId, position: number, active: boolean, may: May): PopupInstance => {
  const { title, icon, side, wholeView, floats = true, size } = PANELS[id];

  return {
    id,
    component: isFullViewId(id) ? undefined : CONTENT[id](may),
    active,
    placementSettings: { [side]: wholeView ? { position, multi: false } : { position, minSize: 200 } },
    ...(size ? { size } : {}),
    settings: {
      icon: <BranchMark panel={id}>{icon}</BranchMark>,
      title,
      width: 350,
      allowLeftSide: true,
      allowRightSide: side === 'right',
      allowFloatingSide: floats && !wholeView,
      allowClose: false,
      resizeHandles: ['se']
    }
  };
};

export const getPopups = ({
  activeIds = [],
  activeIdsRight = [],
  may = () => true
}: {
  /** The panels of each side open as the person left them. */
  activeIds?: string[];
  activeIdsRight?: string[];
  /** Everything, when not said. */
  may?: May;
}): { left: PopupInstance[]; right: PopupInstance[]; floating: PopupInstance[] } => {
  const sideOf = (side: 'left' | 'right', active: string[]) =>
    PANEL_IDS.filter(id => {
      const { side: its, needs } = PANELS[id];

      return its === side && (needs === undefined || may(needs));
    }).map((id, position) => popupOf(id, position, active.includes(id), may));

  return { left: sideOf('left', activeIds), right: sideOf('right', activeIdsRight), floating: [] };
};
