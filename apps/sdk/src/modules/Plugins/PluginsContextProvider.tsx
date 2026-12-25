import { Helmet } from '@dr.pogodin/react-helmet';
import { useCallback, use, useMemo, useState } from 'react';

import { useIsomorphicLayoutEffect } from '@plitzi/nexus/react';
import { getStyle, getLocalCustomStyle } from '@plitzi/sdk-plugins';
import { ComponentContext } from '@plitzi/sdk-shared/elements';
import { get } from '@plitzi/sdk-shared/helpers';
import { NetworkInternalContext } from '@plitzi/sdk-shared/network/react';
import {
  createElementRegistry,
  ElementRegistryContext,
  PluginAssetsContext,
  PluginsContext,
  useCustomAssets
} from '@plitzi/sdk-shared/plugins/react';
import { useRenderSettings } from '@plitzi/sdk-shared/store';

import type { Asset, ComponentDefinition } from '@plitzi/sdk-shared';

export type PluginsContextProviderProps = {
  children: React.ReactNode;
  plugins?: Record<string, ComponentDefinition>;
  sdkStylePath?: string;
  sdkIconsPath?: string;
};

const PluginsContextProvider = ({
  children,
  plugins: pluginsProp,
  sdkStylePath = './plitzi-sdk.css',
  sdkIconsPath = './plitzi-sdk-icons.css'
}: PluginsContextProviderProps) => {
  const { renderMode } = useRenderSettings();
  const { customAssets, registerCustomAssets, unregisterCustomAssets } = useCustomAssets();
  const internalData = use(NetworkInternalContext);
  const plugins = useMemo(() => {
    if (pluginsProp) {
      return pluginsProp;
    }

    return internalData.plugins;
  }, [pluginsProp, internalData]);
  const { components, componentDefinitions } = use(ComponentContext);
  // The registries as one object for the life of the page, which a published page's containers follow instead of the two
  // contexts: each arrival told to the ones whose items it concerns, not to every container.
  const [elementRegistry] = useState(() => createElementRegistry({ components, componentDefinitions, plugins }));
  useIsomorphicLayoutEffect(() => {
    elementRegistry.set({ components, componentDefinitions, plugins });
  }, [elementRegistry, components, componentDefinitions, plugins]);

  // plugins

  const getPluginSettings = useCallback(
    (pluginType: string, attribute?: string, defaultValue: string | number | boolean = '') => {
      if (!attribute) {
        return get(plugins, `${pluginType}.settings`, {});
      }

      return get(plugins, `${pluginType}.settings.${attribute}`, defaultValue);
    },
    [plugins]
  );

  // internal

  const pluginStyleAssets = useMemo(() => getStyle(plugins), [plugins]);

  // The host's own plugins' stylesheets, read from the registry (`components.current`) — the box is a new one whenever
  // the host's plugins change, which is when these do.
  const pluginCustomStyleAssets = useMemo(() => getLocalCustomStyle(components.current), [components]);

  const assetsState = useMemo<Record<string, Asset>>(() => {
    const extraAssets: Record<string, Asset> = {};
    if (renderMode === 'iframe' || renderMode === 'shadow') {
      extraAssets['static-99'] = {
        type: 'link',
        id: 'static-99',
        params: { type: 'text/css', href: sdkStylePath, rel: 'stylesheet' }
      };
      extraAssets['static-100'] = {
        type: 'link',
        id: 'static-100',
        params: { type: 'text/css', href: sdkIconsPath, rel: 'stylesheet' }
      };
    }

    return {
      ...extraAssets,
      ...pluginCustomStyleAssets,
      ...pluginStyleAssets,
      ...customAssets
    };
  }, [pluginCustomStyleAssets, pluginStyleAssets, customAssets, renderMode, sdkStylePath, sdkIconsPath]);

  // Apart from the assets, which change as the page mounts: every container reads this one (`PluginAssetsContext`).
  const pluginsContextValue = useMemo(
    () => ({
      getSettings: getPluginSettings,
      plugins,
      registerCustomAssets,
      unregisterCustomAssets
    }),
    [getPluginSettings, plugins, registerCustomAssets, unregisterCustomAssets]
  );
  const pluginAssetsContextValue = useMemo(() => ({ assets: assetsState }), [assetsState]);

  const helmetAssets = useMemo(
    () =>
      Object.values({ ...pluginStyleAssets, ...customAssets }).map((asset, i) => (
        <asset.type key={i} {...asset.params} />
      )),
    [pluginStyleAssets, customAssets]
  );

  return (
    <>
      <Helmet>{(renderMode === 'raw' || renderMode === 'widget') && helmetAssets}</Helmet>
      <PluginsContext value={pluginsContextValue}>
        <PluginAssetsContext value={pluginAssetsContextValue}>
          <ElementRegistryContext value={elementRegistry}>{children}</ElementRegistryContext>
        </PluginAssetsContext>
      </PluginsContext>
    </>
  );
};

export default PluginsContextProvider;
