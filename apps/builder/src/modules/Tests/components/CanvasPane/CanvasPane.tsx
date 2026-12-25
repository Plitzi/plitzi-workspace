import clsx from 'clsx';
import { use } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { SPACE_THEME_AREA, useTheme } from '@plitzi/sdk-shared/theme/react';
import AppContext from '@pmodules/App/AppContext';
import BuilderArea from '@pmodules/Builder/components/BuilderArea';
import { CANVAS_WIDTHS } from '@pmodules/Builder/helpers/canvasView';
import { siteAddressOf } from '@pmodules/Network/helpers/siteAddress';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import TestStudioContext from '../../studio/TestStudioContext';
import PageAtStep from '../PageAtStep';

export type CanvasPaneProps = {
  externalStyle: string;
};

/**
 * The page the flows are played on: the space itself, live and in preview, in the device the flow chosen is played at —
 * a phone, a tablet, or a browser window. What is pressed on the right is played here, and what is done here is
 * recorded there. Drawn anew for each play, as a new visitor's page.
 */
const CanvasPane = ({ externalStyle }: CanvasPaneProps) => {
  const { active, settling, canvasKey, flow, looking } = use(TestStudioContext);
  const { displayMode, debugMode } = use(AppContext);
  const { resolvedTheme } = useTheme(SPACE_THEME_AREA);
  const [[storedCss, definition]] = useBuilderStore(['schema.settings.customCss', 'schema.definition']);
  const customCss = typeof storedCss === 'string' ? storedCss : '';
  const { server } = useBuilderNetwork();
  const host = siteAddressOf(definition.permanentUrl, server.spacesDomain).replace('https://', '');
  const canvas = (
    <BuilderArea
      key={canvasKey}
      bare
      className="min-h-0"
      externalStyle={externalStyle}
      customCss={customCss}
      displayMode={displayMode}
      previewMode
      debugMode={debugMode}
      showHeader={false}
    />
  );

  // One tree whatever the device — only its width changes: a device changed mid-play must not mount the canvas anew
  // under the page playing on it. The page takes all the room it is given: the whole of it on a desktop, a tablet's or
  // a phone's width on those, the full height always.
  return (
    <div className="flex min-h-0 min-w-0 grow justify-center overflow-hidden">
      <div
        className={clsx(
          'border-ui-line bg-ui-panel relative flex min-h-0 w-full min-w-0 flex-col overflow-hidden rounded-xl border',
          {
            // Behind the page, the canvas' own theme — what shows while it is drawn anew for a play.
            'bg-ui-panel': resolvedTheme === 'light',
            'bg-zinc-950': resolvedTheme === 'dark'
          }
        )}
        // The device's own width, and the border's two pixels: the page in it is drawn at its real size.
        style={displayMode === 'desktop' ? undefined : { maxWidth: CANVAS_WIDTHS[displayMode] + 2 }}
        title={`${host}${flow?.page && flow.page !== '/' ? flow.page : ''}`}
      >
        {/* Drawn once the area has its journeys and the chosen one open: before, it drew the editor's page, then drew
            it anew for the journey's visitor — a reload of the view showed the page signed in, out, and in again. */}
        {active && (
          // Out of sight while the page drawn for a journey is still sent on as it opens: the first thing shown is where
          // it settles, not a sign-in page a signed-in visitor is moved off.
          <div className={clsx('flex min-h-0 grow flex-col', { invisible: settling })}>{canvas}</div>
        )}
        {looking !== undefined && <PageAtStep />}
      </div>
    </div>
  );
};

export default CanvasPane;
