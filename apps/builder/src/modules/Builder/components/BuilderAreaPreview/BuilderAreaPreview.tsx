import ContainerFrame from '@plitzi/plitzi-ui/ContainerFrame';
import { ContainerRootContext } from '@plitzi/plitzi-ui/ContainerRoot';
import { get } from '@plitzi/plitzi-ui/helpers';
import clsx from 'clsx';
import { useCallback, use, useMemo, useRef } from 'react';

import { StoreProvider } from '@plitzi/nexus/react';
import { GlobalSources } from '@plitzi/sdk-elements/dataSource';
import { InteractionsSourcesProvider } from '@plitzi/sdk-interactions';
import { evaluateRuleGroup } from '@plitzi/sdk-shared/conditions';
import { ComponentContext } from '@plitzi/sdk-shared/elements';
import { PlitziProvider } from '@plitzi/sdk-shared/hooks';
import { EnclosingSpaceContext, siteAddressesInCss, SiteOriginContext } from '@plitzi/sdk-shared/react';
import { MOTION_SEEN_CSS } from '@plitzi/sdk-shared/schema';
import { ownHtml } from '@plitzi/sdk-shared/security';
import { useBuilderStore, useRenderOverride } from '@plitzi/sdk-shared/store';
import { useTheme, SPACE_THEME_AREA } from '@plitzi/sdk-shared/theme/react';
import { processCssTokens } from '@plitzi/sdk-style/helpers';
import { schemaVariablesToCss } from '@plitzi/sdk-variables';
import AppContext from '@pmodules/App/AppContext';
import { canvasIconsAssets } from '@pmodules/Builder/helpers/canvasIcons';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import styleFrame from '../../../Builder/Assets/index-iframe.scss?inline';
import useFrameTheme from '../../hooks/useFrameTheme';

export type BuilderAreaPreviewProps = {
  id?: string;
  className?: string;
  previewMode?: boolean;
};

const previewOverride = { previewMode: true };

const BuilderAreaPreview = ({ id = '', className = '', previewMode = false }: BuilderAreaPreviewProps) => {
  const previewRender = useRenderOverride(previewOverride);
  // The canvas renders the environment's code and data: a branch carries its design alone.
  const {
    place: { environment }
  } = useBuilderNetwork();
  const { rootRef } = use(ContainerRootContext);
  const { displayBorderComponents, sdkIconsStylePath } = use(AppContext);
  const assets = useMemo(() => canvasIconsAssets(sdkIconsStylePath), [sdkIconsStylePath]);
  // The same area the canvas uses: a preview of the space is the space, so it is painted the way the space is.
  const { resolvedTheme } = useTheme(SPACE_THEME_AREA);
  const frame = useRef<HTMLIFrameElement>(null);
  useFrameTheme(frame, resolvedTheme);
  const [
    [
      settings = undefined,
      variables = undefined,
      element = undefined,
      styleCache = '',
      routeParams,
      queryParams,
      hostname
    ]
  ] = useBuilderStore([
    'schema.settings',
    'schema.variables',
    `schema.flat.${id}`,
    'style.cache',
    'navigation.routeParams',
    'navigation.queryParams',
    'navigation.hostname'
  ]);

  const getWindow = useCallback(() => {
    if (typeof window !== 'undefined') {
      return window;
    }

    // @todo: Hmm what to put here
    return { innerWidth: 1440, innerHeight: 900 } as Window;
  }, []);

  const plitziContextValue = useMemo(
    () => ({
      settings: { ...settings, previewMode },
      root: { baseElementId: id },
      utils: { getWindow, rootRef }
    }),
    [previewMode, settings, id, getWindow, rootRef]
  );

  const whenData = useMemo(
    () => ({ routeParams, queryParams, hostname, environment }),
    [routeParams, queryParams, hostname, environment]
  );

  const variablesParsed = useMemo(() => {
    if (!variables) {
      return {};
    }

    return variables.reduce((acum, variable) => {
      const { name, value, subValues } = variable;
      if (!Array.isArray(subValues) || subValues.length === 0) {
        return { ...acum, [name]: value };
      }

      const subValue = subValues.find(subValue => evaluateRuleGroup(subValue.when, whenData));
      if (subValue) {
        return { ...acum, [name]: subValue.value };
      }

      return { ...acum, [name]: value };
    }, {});
  }, [variables, whenData]);

  const siteOrigin = use(SiteOriginContext);
  const css = useMemo(() => {
    const cssVariables = schemaVariablesToCss(variablesParsed);
    const own = `${processCssTokens(styleCache, variablesParsed)}\n${settings?.customCss ?? ''}`;

    // No SDK root watches a preview for what comes into view: an arrival waiting to be seen is played as if seen.
    return `:root{${cssVariables}}\n${styleFrame}\n${MOTION_SEEN_CSS}\n@layer plitzi-builder-runtime{${siteAddressesInCss(siteOrigin, own)}}`;
  }, [settings?.customCss, styleCache, variablesParsed, siteOrigin]);

  const { components } = use(ComponentContext);
  const Plugin = useMemo(() => {
    if (!element) {
      return undefined;
    }

    const PluginNode = get(components.current, get(element, 'definition.type', ''), undefined);
    if (!PluginNode) {
      return undefined;
    }

    // The element's own component, from the plugins registered: which one is known only once the element is.
    // eslint-disable-next-line react-hooks/static-components
    return <PluginNode internalProps={{ id, rootId: id }} />;
  }, [components, element, id]);

  return (
    <ContainerFrame
      ref={frame}
      trustedHtml={ownHtml}
      className={clsx('builder-area flex', className)}
      css={css}
      assets={assets}
      style={{ colorScheme: resolvedTheme }}
    >
      <EnclosingSpaceContext value>
        <PlitziProvider value={plitziContextValue}>
          {/* This surface IS the preview, whatever the builder's own toggle says: a scope carrying the surrounding
            settings with that one flag flipped beats threading it as a prop through every provider under here.
            `live`, because a nexus scope inherits nothing by default: without it this one held `render` and nothing
            else, and every element under it failed to find itself in `schema.flat`. */}
          <StoreProvider value={previewRender} inherit="live">
            <GlobalSources>
              <InteractionsSourcesProvider>
                <div
                  className={clsx('builder-iframe', {
                    'builder--display-component-border display-component-border--black':
                      displayBorderComponents === 'black',
                    'builder--display-component-border display-component-border--white':
                      displayBorderComponents === 'white'
                  })}
                  style={{ width: '100%', display: 'flex', height: '100%' }}
                >
                  {Plugin}
                </div>
              </InteractionsSourcesProvider>
            </GlobalSources>
          </StoreProvider>
        </PlitziProvider>
      </EnclosingSpaceContext>
    </ContainerFrame>
  );
};

export default BuilderAreaPreview;
