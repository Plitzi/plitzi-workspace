import clsx from 'clsx';
import { use, useMemo, useRef } from 'react';

import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { PLITZI_MARK_DATA_URL } from '@plitzi/sdk-shared/schema';
import AppContext from '@pmodules/App/AppContext';
import { BranchCompareCanvas, VersionCompareCanvas } from '@pmodules/Branches/components/BranchCompare';

import BuilderPlugin from './BuilderPlugin';
import BuilderArea from './components/BuilderArea';
import PreviewDock from './components/BuilderArea/PreviewDock';
import { PreviewDockContext } from './components/BuilderArea/previewDockRoom';
import usePreviewDock from './components/BuilderArea/usePreviewDock';
import CanvasGround from './components/CanvasGround';

import type { BuilderContextValue } from '@plitzi/sdk-shared/builder';
import type { ComponentGround } from '@pmodules/Components/preview';

export type BuilderProps = {
  pages?: string[];
  customCss?: string;
  externalStyle?: string;
  /** What a component open in the canvas is drawn on: the ground around the instance it is shown as. */
  ground?: ComponentGround;
};

const Builder = ({ pages = [], customCss = '', externalStyle = '', ground }: BuilderProps) => {
  const builderContextValue = use(BuilderContext);
  const { multiPagesMode, builderElementPermissions, mode, hasMultiPages } = builderContextValue;
  const { displayMode, previewMode, mobilePreview, debugMode, comparing, comparingVersion } = use(AppContext);
  // Every hook before the empty state: the first page added, or the last removed, must not change how many ran.
  const empty = pages.length === 0 && mode === 'normal';
  const canvasRow = useRef<HTMLDivElement>(null);
  // The preview's visitor choices beside the canvas, where there is room for them; under the address bar's button else.
  // A branch compared in the preview takes the canvas's place, and leaves the preview's panel its room beside it.
  const comparingHere =
    previewMode && (comparing !== undefined || comparingVersion !== undefined) && mode === 'normal' && !empty;
  // Measured again once the comparison is put away: the canvas it measures is drawn anew.
  const roomBeside = usePreviewDock(
    canvasRow,
    previewMode && mode === 'normal' && !multiPagesMode && !empty && !comparingHere
  );
  const docked = roomBeside || comparingHere;

  const contextsMemo = useMemo<Record<string, BuilderContextValue>>(
    () =>
      pages.reduce(
        (acum, page) => ({
          ...acum,
          [page]: { ...builderContextValue, baseContext: { baseElementId: page }, builderElementPermissions }
        }),
        {}
      ),
    [pages, builderElementPermissions, builderContextValue]
  );

  if (empty) {
    return (
      <div className="relative flex min-w-0 grow basis-0 flex-col items-center overflow-auto">
        <div
          className="absolute top-[50%] h-100 w-100 translate-y-[-50%] bg-contain bg-no-repeat opacity-20"
          style={{ backgroundImage: `url("${PLITZI_MARK_DATA_URL}")` }}
        />
        <div>Please add your first page</div>
      </div>
    );
  }

  return (
    <PreviewDockContext value={docked}>
      <CanvasGround
        ref={canvasRow}
        className={clsx('relative flex min-w-0 grow basis-0 overflow-auto', { 'justify-center': !multiPagesMode })}
      >
        {/* A branch compared in the preview takes the canvas's place; the preview's panel stays beside it. */}
        {comparingHere && comparing !== undefined && <BranchCompareCanvas branch={comparing} />}
        {comparingHere && comparingVersion !== undefined && <VersionCompareCanvas comparing={comparingVersion} />}
        {!comparingHere && (!multiPagesMode || mode !== 'normal') && (
          <BuilderArea
            externalStyle={externalStyle}
            customCss={customCss}
            displayMode={displayMode}
            previewMode={previewMode}
            debugMode={debugMode}
            ground={ground}
          />
        )}
        {mobilePreview && mode === 'normal' && displayMode !== 'mobile' && !previewMode && (
          <BuilderArea
            className="basis-106.25"
            externalStyle={externalStyle}
            customCss={customCss}
            mobilePreview
            displayMode="mobile"
            headerTitle="Mobile Preview"
            previewMode
            ground={ground}
          />
        )}
        {multiPagesMode &&
          hasMultiPages &&
          pages.map(page => (
            <BuilderContext key={page} value={contextsMemo[page]}>
              <BuilderArea
                externalStyle={externalStyle}
                customCss={customCss}
                displayMode={displayMode}
                previewMode={previewMode}
                debugMode={debugMode}
              />
            </BuilderContext>
          ))}
        {docked && <PreviewDock />}
      </CanvasGround>
    </PreviewDockContext>
  );
};

Builder.Plugin = BuilderPlugin;

export default Builder;
