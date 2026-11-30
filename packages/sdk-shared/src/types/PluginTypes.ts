import type { ComponentDefinition } from './ElementTypes';
import type { Element } from './SchemaTypes';
import type { DisplayMode, StyleAttributes } from './StyleTypes';

/**
 * A child an element starts with when it is added (`initialItems`): its type — with that type's own defaults — or its type
 * and the attributes it starts with instead: a banner's three buttons, each saying what it does.
 */
export type InitialItem = string | { type: string; attributes?: Record<string, unknown> };

export type PluginSchema = {
  attributes: Element['attributes'];
  builder: PluginBuilder;
  initialItems?: InitialItem[];
  definition: Element['definition'];
  /** The attributes a role that edits the content and not the design may change; none, it may change none. */
  contentAttributes?: string[];
  /**
   * The element this one only works somewhere inside — a carousel's track, an A/B test's variant: the builder's
   * catalogue lists it after that one, as a part of it.
   */
  ancestorType?: string;
  defaultStyle: {
    name: string;
    displayMode: DisplayMode;
    style: StyleAttributes;
    subTypes?: Record<string, Omit<PluginSchema['defaultStyle'], 'subTypes'>>;
    bindingsAllowed: {
      attributes: { path: string; label: string }[];
      initialState: { path: string; label: string }[];
    };
  };
};

export type ManifestAsset = {
  integrity?: string;
  src?: string;
  srcPath?: string;
  url?: string;
  type: 'style' | 'script'; // @todo: Asset['type'];
  isMain?: boolean;
};

export type PluginManifest = {
  assets: Record<string, ManifestAsset>;
  assetsSettings: Record<string, ManifestAsset>;
  author: string;
  icon?: string;
  definition: {
    name: string;
    backgroundColor: string;
    category: string;
    icon: string;
    license: string;
    owner: string;
    verified: boolean;
    website: string;
  };
  pluginSchema: Record<string, PluginSchema>;
  root: string;
  runtime: {
    module: string;
    scope: string;
  };
  created: string;
  updated: string;
  version: string;
};

export type PluginBuilder = {
  canDelete?: boolean;
  canDragDrop?: boolean;
  canSelect?: boolean;
  canMove?: boolean;
  canSnippet?: boolean;
  itemsAllowed?: string[];
  itemsNotAllowed?: string[];
};

export type Asset =
  | {
      id: string;
      type: 'link';
      params: { href: string; type: 'text/css'; rel: 'stylesheet' } & Record<string, string>;
      isMain?: boolean;
    }
  | {
      id: string;
      type: 'script';
      params: { src: string; type: 'text/javascript' } & Record<string, string>;
      isMain?: boolean;
    };

export type Plugin = {
  assets: Asset[];
  assetsSettings: Omit<Asset, 'isMain'>[];
  attributes: ComponentDefinition['attributes'];
  builder: PluginBuilder;
  defaultStyle: ComponentDefinition['defaultStyle'];
  isMain?: boolean;
  manifest: PluginManifest;
  market: ComponentDefinition['market'];
  resource: string;
  settings: Record<string, unknown>;
  subPlugins?: string[];
  type: string;
};

/**
 * What draws a space's plugins: the plugins, and how to register styles. Stable while a page mounts — every container
 * reads it — so the styles registered are in `PluginAssetsContextValue`, a context of their own.
 */
export type PluginsContextValue = {
  plugins: Record<string, ComponentDefinition>;
  dispatchPlugins?: unknown;
  add?: (pluginType: string, resource?: string) => Promise<boolean>;
  setSettings?: (pluginType: string, attribute: string, value: string) => Promise<boolean>;
  getSettings?: (
    pluginType: string,
    attribute?: string,
    defaultValue?: string | number | boolean
  ) => ComponentDefinition['settings'] | string | number | boolean;
  update?: (plugin: ComponentDefinition, resource?: string) => Promise<boolean>;
  remove?: (pluginType: string) => Promise<boolean>;
  registerCustomAssets: (assets: Asset[]) => void;
  unregisterCustomAssets: (assets: string[]) => void;
  pluginSettingsStyles?: Record<string, string[]>;
};

/** The stylesheets registered by the space's plugins and elements, for what paints them. */
export type PluginAssetsContextValue = {
  assets: Record<string, Asset>;
};

// Raw

export type PluginRaw = {
  resource: string;
  settings: Plugin['settings'];
  type: string;
};
