import { memo, use, useMemo } from 'react';

import { StoreProvider } from '@plitzi/nexus/react';
import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { ComponentContext } from '@plitzi/sdk-shared/elements';
import { SPACE_THEME_AREA, ThemeScopeContext, createThemeStore, setAreaTheme } from '@plitzi/sdk-shared/theme/react';
import BuilderArea from '@pmodules/Builder/components/BuilderArea';

import type { PageSchema } from '../../../../helpers/pageSchema';
import type { DisplayMode } from '@plitzi/sdk-shared';
import type { SketchScheme } from '@plitzi/sdk-shared/sketch';

export type PageCanvasProps = {
  schema: PageSchema;
  width: number;
  height: number;
  /** The space's own CSS, under the page's. */
  customCss: string;
  /** The space's breakpoint it is drawn at: a page's width. */
  displayMode: DisplayMode;
  /** Drawn light or dark whatever the canvas's scheme: the page's own. */
  scheme?: SketchScheme;
};

/**
 * A page of the sketch drawn as the space draws it: its objects as the space's elements, in a canvas of the builder's
 * with the space's design — tokens, classes, fonts. A picture: what is picked and moved is the handles over it.
 */
const PageCanvas = ({ schema, width, height, customCss, displayMode, scheme }: PageCanvasProps) => {
  const builderContext = use(BuilderContext);
  const { getComponent } = use(ComponentContext);
  const scope = useMemo(() => ({ schema: { flat: schema.flat } }), [schema.flat]);
  // The canvas resolves its root through the builder: here it is this page's, whichever page the builder is on.
  const context = useMemo(() => {
    const root = Object.hasOwn(schema.flat, schema.rootId) ? schema.flat[schema.rootId] : undefined;

    return {
      ...builderContext,
      baseContext: { baseElementId: schema.rootId },
      builderGetBaseElement: () => (root ? { data: root, Plugin: getComponent(root.definition.type) } : undefined)
    };
  }, [builderContext, getComponent, schema.flat, schema.rootId]);

  // A page drawn light or dark whatever the canvas is: a theme of its own, only the space's area set — every token of
  // the space as it is in that scheme, not two swapped.
  const theme = useMemo(() => {
    if (!scheme) {
      return undefined;
    }

    const own = createThemeStore(`Sketch:${schema.rootId}:theme`);
    setAreaTheme(SPACE_THEME_AREA, scheme, own);

    return own;
  }, [schema.rootId, scheme]);

  const area = (
    <BuilderArea
      bare
      previewMode
      showHeader={false}
      displayMode={displayMode}
      customCss={`${customCss}\n${schema.css}`}
      studio={false}
    />
  );

  return (
    <div aria-hidden className="pointer-events-none flex" style={{ width, height }}>
      <StoreProvider inherit="live" name={`Sketch:${schema.rootId}`} value={scope}>
        <BuilderContext value={context}>
          {theme ? <ThemeScopeContext value={theme}>{area}</ThemeScopeContext> : area}
        </BuilderContext>
      </StoreProvider>
    </div>
  );
};

export default memo(PageCanvas);
