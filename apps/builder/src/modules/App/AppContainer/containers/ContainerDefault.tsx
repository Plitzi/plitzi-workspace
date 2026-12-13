import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { PopupSidePanel } from '@plitzi/plitzi-ui/Popup';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import useSidePanelRoom from '@pmodules/App/hooks/useSidePanelRoom';
import Builder from '@pmodules/Builder';
import { useOpenComponent } from '@pmodules/Components';
import ComponentBanner from '@pmodules/Components/components/ComponentBanner';

import type { ReactNode } from 'react';

/** Room for the style inspector's controls side by side without a label cut; the person widens it from there. */
const RIGHT_PANEL_WIDTH = 380;

export type ContainerDefaultProps = {
  previewMode?: boolean;
  externalStyle?: string;
  /** What is drawn in the canvas's place, between the sidebars: a sketch. The page's canvas when not said. */
  canvas?: ReactNode;
};

const ContainerDefault = ({ previewMode = false, externalStyle = '', canvas }: ContainerDefaultProps) => {
  const [[storedCss, pages]] = useBuilderStore(['schema.settings.customCss', 'schema.pages']);
  const customCss = typeof storedCss === 'string' ? storedCss : '';
  const { component, ground, placements, shownAs, showAs } = useOpenComponent();
  const [width, setWidth] = useStorage('builder-state.popupSidePanel.width.right', RIGHT_PANEL_WIDTH);
  // Its share of a narrow window at most (below 1280 px) — the right's the larger, its tools need it — the canvas
  // between the two panels keeping half the window to work in.
  const room = useSidePanelRoom(320, 260, 0.28);

  return (
    <div className="flex w-full grow">
      <div className="flex grow basis-0 flex-col">
        {canvas}
        {!canvas && component && !previewMode && (
          <ComponentBanner component={component} placements={placements} shownAs={shownAs} onShowAs={showAs} />
        )}
        {!canvas && (
          <Builder
            externalStyle={externalStyle}
            customCss={customCss}
            pages={pages}
            ground={component ? ground : undefined}
          />
        )}
      </div>
      {!previewMode && (
        <PopupSidePanel
          className="max-h-[calc(100vh-48px)] overflow-y-auto"
          size="md"
          placementTabs="right"
          placement="right"
          minWidth={room.minWidth}
          maxWidth={room.maxWidth}
          width={width}
          canHide
          onResize={setWidth}
        />
      )}
    </div>
  );
};

export default ContainerDefault;
