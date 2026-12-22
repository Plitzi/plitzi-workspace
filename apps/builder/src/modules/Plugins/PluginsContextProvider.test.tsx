import { act, fireEvent, render } from '@testing-library/react';
import { use } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { ComponentProvider } from '@plitzi/sdk-elements/Component';
import { ComponentContext } from '@plitzi/sdk-shared/elements';
import { NetworkContext } from '@plitzi/sdk-shared/network/react';
import {
  createElementRegistry,
  ElementRegistryContext,
  PluginAssetsContext,
  PluginsContext
} from '@plitzi/sdk-shared/plugins/react';
import Elements from '@pmodules/Elements/Elements';

import PluginsContextProvider from './PluginsContextProvider';

import type {
  ComponentContextValue,
  ComponentDefinition,
  ComponentPluginWithHOC,
  PluginAssetsContextValue,
  PluginsContextValue
} from '@plitzi/sdk-shared';
import type { NetworkContextValue } from '@plitzi/sdk-shared/network/react';
import type { ElementRegistry } from '@plitzi/sdk-shared/plugins/react';

// The catalog under test is the elements': the space's components — their chip and their list — read a store these
// tests do not mount, and a space with none is all they need of it.
// Adding by a click needs the whole builder; what is checked here is which elements are listed.
vi.mock('@pmodules/Builder/hooks/useAddElement', () => ({ default: () => () => true }));
vi.mock('@pmodules/Components', () => ({ default: () => null }));
vi.mock('@plitzi/sdk-shared/store', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/sdk-shared/store')>()),
  useBuilderStore: () => [{}]
}));

// Only what the catalog and the stylesheet map read of an installed plugin; the full type describes far more.
const plugin = (type: string, label: string) =>
  ({
    type,
    definition: { type, label },
    market: { category: 'Plugins' },
    assets: [{ type: 'link', id: `${type}.css`, params: { href: `/${type}.css` } }]
  }) as unknown as ComponentDefinition;

const installed = { weather: plugin('weather', 'Weather card'), clock: plugin('clock', 'World clock') };

/** The builder as far as installing plugins goes: the context, the component registry and the open catalog. */
const renderBuilder = () => {
  // The network only has to say the removal went through; the stubbed value is the one method the provider calls.
  const mutate = vi.fn(() => Promise.resolve({ success: true, result: { plugins: [] } }));
  // The space's one channel, as a builder holds it: handlers by event, and a way to deliver one as another builder.
  const handlers = new Map<string, (payload: unknown) => void>();
  const subscriptionManager = {
    subscribe: (event: string, callback: (payload: unknown) => void) => {
      handlers.set(event, callback);

      return () => handlers.delete(event);
    },
    unsubscribe: vi.fn(),
    stop: vi.fn()
  };
  const deliver = (event: string, payload: unknown) => handlers.get(event)?.(payload);
  const contexts: {
    plugins?: PluginsContextValue;
    assets?: PluginAssetsContextValue;
    components?: ComponentContextValue;
  } = {};
  const Probe = () => {
    contexts.plugins = use(PluginsContext);
    contexts.assets = use(PluginAssetsContext);
    contexts.components = use(ComponentContext);

    return null;
  };

  const tree = () => (
    <NetworkContext value={{ mutate, subscriptionManager } as unknown as NetworkContextValue}>
      <ComponentProvider>
        <PluginsContextProvider plugins={installed}>
          <Probe />
          <Elements />
        </PluginsContextProvider>
      </ComponentProvider>
    </NetworkContext>
  );

  const view = render(tree());
  // Registered the way `add` registers one, into the registry the catalog reads.
  contexts.components?.registerDefinition(installed);
  view.rerender(tree());
  // Narrowed to the plugins': the catalog starts with every category there is.
  fireEvent.change(view.getByRole('combobox', { name: 'Category' }), { target: { value: 'Plugins' } });

  return { ...view, contexts, mutate, deliver };
};

describe('PluginsContextProvider — removing a plugin', () => {
  it('takes its elements out of the open catalog and keeps the other plugins’ stylesheets', async () => {
    const { contexts, getByTitle, queryByTitle, mutate } = renderBuilder();

    expect(getByTitle(/^Weather card/)).toBeTruthy();
    expect(contexts.assets?.assets).toHaveProperty(btoa('weather.css'));
    expect(contexts.assets?.assets).toHaveProperty(btoa('clock.css'));

    await act(async () => {
      await contexts.plugins?.remove?.('weather');
    });

    expect(mutate).toHaveBeenCalledWith('SpaceRemovePlugin', { pluginType: 'weather' });
    expect(contexts.plugins?.plugins).not.toHaveProperty('weather');
    expect(contexts.components?.componentDefinitions.current).not.toHaveProperty('weather');
    expect(queryByTitle(/^Weather card/)).toBeNull();
    expect(getByTitle(/^World clock/)).toBeTruthy();
    expect(contexts.assets?.assets).not.toHaveProperty(btoa('weather.css'));
    // Every plugin stylesheet used to go with the first plugin removed.
    expect(contexts.assets?.assets).toHaveProperty(btoa('clock.css'));
  });
});

/**
 * A change another builder made — a collaborator, or `plitzi plugin upload` with no builder open — arriving on the
 * space's channel, applied here without a reload and without a mutation of this builder's own.
 */
describe('PluginsContextProvider — changes from elsewhere', () => {
  it('takes a plugin somebody else removed out of the catalog', async () => {
    const { contexts, queryByTitle, getByTitle, mutate, deliver } = renderBuilder();

    await act(async () => {
      deliver('SPACE_REMOVE_PLUGIN', { pluginType: 'weather' });
      await Promise.resolve();
    });

    expect(mutate).not.toHaveBeenCalled();
    expect(contexts.plugins?.plugins).not.toHaveProperty('weather');
    expect(queryByTitle(/^Weather card/)).toBeNull();
    expect(getByTitle(/^World clock/)).toBeTruthy();
  });

  it('stops listening when it unmounts', () => {
    const { unmount, deliver, contexts } = renderBuilder();
    const before = contexts.plugins?.plugins;

    unmount();
    deliver('SPACE_REMOVE_PLUGIN', { pluginType: 'weather' });

    expect(contexts.plugins?.plugins).toBe(before);
  });
});

describe('PluginsContextProvider — a plugin the host hands over in its own code', () => {
  // A `local-custom` plugin's stylesheet was read off the registry's box rather than its contents (`components`, not
  // `components.current`), and every such plugin drew without its CSS.
  it('loads its stylesheets with the space’s', () => {
    // A component and what the registry reads of it: a type and its assets.
    const seatPicker = Object.assign(() => null, {
      type: 'seatPicker',
      assets: [
        {
          type: 'link',
          id: 'seat-picker.css',
          params: { href: '/seat-picker.css', type: 'text/css', rel: 'stylesheet' }
        }
      ]
    }) as unknown as ComponentPluginWithHOC;
    let assets: PluginAssetsContextValue | undefined;
    const Probe = () => {
      assets = use(PluginAssetsContext);

      return null;
    };

    render(
      <NetworkContext
        value={{ subscriptionManager: { subscribe: () => () => undefined } } as unknown as NetworkContextValue}
      >
        <ComponentProvider localCustomComponents={{ seatPicker }}>
          <PluginsContextProvider plugins={{}}>
            <Probe />
          </PluginsContextProvider>
        </ComponentProvider>
      </NetworkContext>
    );

    expect(assets?.assets).toHaveProperty(btoa('seat-picker.css'));
    expect(assets?.assets[btoa('seat-picker.css')]).toMatchObject({
      type: 'link',
      params: { href: '/seat-picker.css' }
    });
  });
});

/**
 * The builder is drawn by a page of its host — a space's page with the builder as its plugin — whose SDK keeps a registry
 * of that page's elements. The canvas's containers followed it in preview, found none of the edited space's plugins in
 * it, and drew nothing where each one was: Meridian's globe was gone the moment Preview was pressed.
 */
describe('PluginsContextProvider — inside its host page', () => {
  it('leaves the host page’s element registry outside: the canvas reads the builder’s own contexts', () => {
    const host = createElementRegistry({
      components: { current: {} },
      componentDefinitions: { current: {} },
      plugins: { plitziBuilder: plugin('plitziBuilder', 'Builder') }
    });
    const seen: { registry?: ElementRegistry | null } = { registry: null };
    const Probe = () => {
      seen.registry = use(ElementRegistryContext);

      return null;
    };
    const mutate = vi.fn();
    const subscriptionManager = { subscribe: () => () => undefined, unsubscribe: vi.fn(), stop: vi.fn() };

    render(
      <ElementRegistryContext value={host}>
        <NetworkContext value={{ mutate, subscriptionManager } as unknown as NetworkContextValue}>
          <ComponentProvider>
            <PluginsContextProvider plugins={installed}>
              <Probe />
            </PluginsContextProvider>
          </ComponentProvider>
        </NetworkContext>
      </ElementRegistryContext>
    );

    expect(seen.registry).toBeUndefined();
  });
});
