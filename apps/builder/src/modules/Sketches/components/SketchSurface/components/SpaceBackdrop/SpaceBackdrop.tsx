import { memo, use, useMemo } from 'react';

import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { ComponentContext } from '@plitzi/sdk-shared/elements';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import BuilderArea from '@pmodules/Builder/components/BuilderArea';

import type { SketchPage } from '@plitzi/sdk-shared/sketch';

export type SpaceBackdropProps = {
  page: SketchPage;
  source: Extract<SketchPage['source'], { kind: 'space-part' }>;
  customCss: string;
};

/**
 * The rest of the space's page around a part taken into a sketch, drawn dimmed and out of reach behind it: what is
 * tried on the part is seen in the page as it would look changed. Drawn from the space as it is now.
 */
const SpaceBackdrop = ({ page, source, customCss }: SpaceBackdropProps) => {
  const builderContext = use(BuilderContext);
  const { getComponent } = use(ComponentContext);
  const [spacePage = undefined] = useBuilderStore(`schema.flat.${source.pageId}`);
  const context = useMemo(
    () => ({
      ...builderContext,
      baseContext: { baseElementId: source.pageId },
      builderGetBaseElement: () =>
        spacePage ? { data: spacePage, Plugin: getComponent(spacePage.definition.type) } : undefined
    }),
    [builderContext, getComponent, source.pageId, spacePage]
  );

  if (!spacePage) {
    return null;
  }

  return (
    <div
      aria-hidden
      // Never in the way: a press on it is a press on the sketch's ground — a drag of the view.
      className="pointer-events-none! absolute flex opacity-30 **:pointer-events-none!"
      style={{ left: page.x - source.x, top: page.y - source.y, width: source.pageWidth, height: source.pageHeight }}
    >
      <BuilderContext value={context}>
        <BuilderArea bare previewMode showHeader={false} displayMode="desktop" customCss={customCss} studio={false} />
      </BuilderContext>
    </div>
  );
};

export default memo(SpaceBackdrop);
