import { ContainerRootContext } from '@plitzi/plitzi-ui/ContainerRoot';
import ContainerShadow from '@plitzi/plitzi-ui/ContainerShadow';
import ErrorBoundary from '@plitzi/plitzi-ui/ErrorBoundary';
import clsx from 'clsx';
import { useCallback, use, useMemo } from 'react';

import { defaultElementsSettings } from '@plitzi/sdk-elements/builder';
import { AssetPickerContext, BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { ComponentContext } from '@plitzi/sdk-shared/elements';
import { emptyObject } from '@plitzi/sdk-shared/helpers';
import { PlitziProvider } from '@plitzi/sdk-shared/hooks';
import { PluginsContext } from '@plitzi/sdk-shared/plugins/react';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { useTheme } from '@plitzi/sdk-shared/theme/react';
import AppContext from '@pmodules/App/AppContext';
import InstanceTools from '@pmodules/Components/components/InstanceTools';
import { useAssetPicker } from '@pmodules/Resources/components/AssetPicker';

import BoundAttributes from './BoundAttributes';

import type { ComponentPlugin, ElementBinding, ElementRuntime } from '@plitzi/sdk-shared';
import type { PlitziContextValue } from '@plitzi/sdk-shared/hooks';
import type { FC } from 'react';

export type ElementSettingsProps = {
  id?: string;
  type?: string;
  attributes?: Record<string, unknown>;
  /** Where the element resolves its data. Lives on the definition, not the attributes, but a provider's settings
   *  panel has to show and change it — everything else about that panel depends on which side is fetching. */
  runtime?: ElementRuntime;
  /** What binds its attributes: a panel says where a bound value comes from instead of offering to write it. */
  bindings?: ElementBinding[];
  /** `undefined` removes the key, as the element tools do. */
  handleChange?: (key: string, value: string | boolean | number | object | undefined, isDefinition?: boolean) => void;
};

const ElementSettings = ({
  id = '',
  type = '',
  attributes = emptyObject,
  runtime,
  bindings,
  handleChange
}: ElementSettingsProps) => {
  const { previewMode, displayBorderComponents } = use(AppContext);
  const { getComponent } = use(ComponentContext);
  const { resolvedTheme } = useTheme();
  const Plugin = getComponent(type) as ComponentPlugin | undefined;
  const { pluginSettingsStyles } = use(PluginsContext);
  const [[variables = emptyObject, currentPageId]] = useBuilderStore([
    'runtime.sources.variables',
    'navigation.currentPageId'
  ]);
  const {
    baseContext: { baseElementId }
  } = use(BuilderContext);
  const { rootRef } = use(ContainerRootContext);

  const pickAsset = useAssetPicker();

  const getWindow = useCallback(() => window, []);

  const plitziContextValue = useMemo<PlitziContextValue>(
    () => ({
      settings: {
        previewMode,
        currentPageId,
        theme: resolvedTheme
      },
      root: {
        baseElementId
      },
      utils: {
        displayBorderComponents,
        getWindow,
        rootRef
      }
    }),
    [previewMode, currentPageId, resolvedTheme, baseElementId, displayBorderComponents, getWindow, rootRef]
  );

  // A panel takes its own element's attributes as props: no one props type is every element's or every plugin's.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- each panel's props are its element's own
  const Settings = (Plugin?.pluginSettings ?? defaultElementsSettings[type]) as FC<any> | undefined;
  // An instance of one of the space's components: what places it is the builder's, not the element's own settings.
  const componentId =
    type === 'reference' && attributes.referenceType === 'component' && typeof attributes.referenceId === 'string'
      ? attributes.referenceId
      : undefined;

  const boundAttributes = useMemo(
    () =>
      Object.fromEntries(
        (bindings ?? []).filter(({ enabled }) => enabled !== false).map(({ to, source }) => [to, source])
      ),
    [bindings]
  );

  const elementName = Plugin?.content.definition.label ?? type;

  const children = useMemo(
    () => (
      <PlitziProvider value={plitziContextValue}>
        <ErrorBoundary>
          {Settings && (
            <div className={clsx('flex h-full flex-col', { dark: resolvedTheme === 'dark' })}>
              {/* The tab says Settings already: what starts here is the element's own, said by its name. */}
              <div className="border-ui-line mt-1 mb-1 border-t pt-3">
                <span className="text-ui-fg-subtle text-[11px] font-semibold tracking-wide uppercase">
                  {elementName}
                </span>
              </div>
              {type !== 'list' && <BoundAttributes attributes={boundAttributes} />}
              <AssetPickerContext value={pickAsset}>
                <Settings
                  {...attributes}
                  id={id}
                  runtime={runtime}
                  variables={variables}
                  boundAttributes={boundAttributes}
                  onUpdate={handleChange}
                />
              </AssetPickerContext>
              {componentId && <InstanceTools instanceId={id} componentId={componentId} />}
            </div>
          )}
          {!Settings && <div className="element-tools--empty">No settings available.</div>}
        </ErrorBoundary>
      </PlitziProvider>
    ),
    [
      plitziContextValue,
      pickAsset,
      Settings,
      resolvedTheme,
      elementName,
      attributes,
      id,
      runtime,
      variables,
      boundAttributes,
      handleChange,
      componentId,
      type
    ]
  );

  if (Plugin && pluginSettingsStyles?.[type] && pluginSettingsStyles[type].length > 0) {
    return (
      <ContainerShadow
        className="flex h-full flex-col"
        fallback={
          <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <link
              rel="stylesheet"
              href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/7.0.1/css/all.min.css"
              integrity="sha512-2SwdPD6INVrV/lHTZbO2nodKhrnDdJK9/kg2XD1r9uGqPo1cUbujc+IYdlYdEErWNu69gVcYgdxlmVmzTWnetw=="
              crossOrigin="anonymous"
              referrerPolicy="no-referrer"
            />
            <i className="fa-solid fa-sync fa-spin fa-3x" />
          </div>
        }
      >
        {pluginSettingsStyles[type].map((style, i) => (
          <ContainerShadow.Link key={i} href={style} />
        ))}
        <ContainerShadow.Content>{children}</ContainerShadow.Content>
      </ContainerShadow>
    );
  }

  return children;
};

export default ElementSettings;
