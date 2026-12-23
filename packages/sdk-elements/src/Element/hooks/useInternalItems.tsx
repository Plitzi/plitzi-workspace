import { Fragment, isValidElement, Suspense, use, useCallback, useMemo, useRef, useSyncExternalStore } from 'react';

import { useStoreById } from '@plitzi/nexus/react';
import { ComponentContext } from '@plitzi/sdk-shared/elements';
import { passesFlagGate } from '@plitzi/sdk-shared/flags';
import { ElementRegistryContext, PluginsContext } from '@plitzi/sdk-shared/plugins/react';
import { useCommonStore } from '@plitzi/sdk-shared/store';

import DrawnApartContext from '../DrawnApartContext';
import pluginSelector, { getRemoteSettings } from '../helpers/pluginSelector';
import { useLayoutBody } from '../LayoutBody';
import ServerStaticShell from '../ServerStaticShell';

import type { StoreApi } from '@plitzi/nexus';
import type { CommonState, ComponentDefinition, Element, ElementLayout, InternalPropsSTG1 } from '@plitzi/sdk-shared';
import type { ElementRegistry, ElementRegistrySnapshot } from '@plitzi/sdk-shared/plugins/react';
import type { ReactNode } from 'react';

const isServer = typeof window === 'undefined';

const NO_IDS: readonly string[] = [];

/**
 * Keys for what joins the items' list without being an item. By position, the page body was remounted whenever the
 * container gained or lost an item; and since an element id always opens with a letter, these never meet an item's key.
 */
const LAYOUT_BODY_KEY = '#layout-body';
const CHILDREN_KEY = '#children';

const storeSubscriber = () => () => {};
// Typed `boolean` rather than left to infer `true`/`false`: what these mean is "hydrating or not", and a literal
// type turns every later reading of it into a condition the compiler believes it already knows the answer to.
const snapshot = (): boolean => true;
const serverSnapshot = (): boolean => false;

/** Which of the item types (`a|b|…`) the registry holds — as a component (`c`), a plugin (`p`) — one string to compare. */
const typesHeldIn = (itemTypesKey: string, { components, plugins }: ElementRegistrySnapshot): string =>
  itemTypesKey
    .split('|')
    .map(type => (type === '' ? '' : `${type in components.current ? 'c' : ''}${type in plugins ? 'p' : ''}`))
    .join('|');

/**
 * Draws an element again as an item of its is put under a flag, or taken out, while a space is edited: a gated item is
 * not drawn, so it cannot follow its own. A published page's never change, and follow nothing.
 */
const useItemGates = (store: StoreApi<CommonState>, items: string[] | undefined, edited: boolean): void => {
  const itemsKey = edited && items ? items.join('|') : '';
  const subscribe = useCallback(
    (listener: () => void) => {
      const stops = itemsKey
        .split('|')
        .filter(Boolean)
        .map(id => store.subscribePath(`schema.flat.${id}.definition.flag`, listener));

      return () => stops.forEach(stop => stop());
    },
    [itemsKey, store]
  );
  const gates = () =>
    itemsKey
      .split('|')
      .map(id => (id === '' ? undefined : store.getPath(`schema.flat.${id}.definition.flag`)))
      .map(gate => (gate ? `${gate.name}:${String(gate.is)}` : ''))
      .join('|');

  useSyncExternalStore(subscribe, gates, gates);
};

/** The registries as `registry` keeps them, or — where none is followed — as the two contexts, whose changes draw again. */
const useRegistries = (registry: ElementRegistry | undefined): ElementRegistrySnapshot => {
  if (registry) {
    return registry.get();
  }

  const { components, componentDefinitions } = use(ComponentContext);

  return { components, componentDefinitions, plugins: use(PluginsContext).plugins };
};

/** The same list as `previous` when it holds the same elements: what the memo below is keyed on stays put between renders. */
const sameElements = (previous: readonly (Element | undefined)[], next: readonly (Element | undefined)[]): boolean =>
  previous.length === next.length && previous.every((element, index) => element === next[index]);

type InternalItemsProps = {
  id: string;
  /** The nearest scope's store, which the items are read from. */
  store: StoreApi<CommonState>;
  /** The flags an item's gate reads (`runtime.sources.flags`), read with the element's other values. */
  flags: Record<string, boolean>;
  definition: Element['definition'];
  plitziElementLayout?: ElementLayout;
  children: ReactNode | ReactNode[];
  previewMode?: boolean;
  visible?: boolean;
};

/**
 * Whether the element's items are built at all: always outside the builder's preview and for an `eager` element, else
 * while it is visible — or, for a `lazy` one, once it has been.
 *
 * The strategy is the instance's own, else the one its TYPE declares, else `eager`. Per type because the right default
 * depends on what the element is: a modal starts hidden and is worth deferring, while a container is on screen almost
 * always and deferring it would only add a render cycle before the page appears. Read from the declaration at render
 * rather than trusted to have been copied onto the instance, so a modal authored before its type declared one follows it
 * too.
 *
 * Only `previewMode` defers — the builder must keep every subtree mounted no matter what. An author hides a modal and
 * then has to be able to open, select and edit what is inside it; a tree whose items the canvas refuses to build is a
 * tree with nothing to drop an element into. The strategy is a RUNTIME optimisation, and the builder is not the runtime.
 */
const mountsItems = (
  definition: Element['definition'],
  componentDefinitions: ElementRegistrySnapshot['componentDefinitions'],
  previewMode: boolean | undefined,
  visible: boolean,
  revealed: boolean
): boolean => {
  // The registry's type promises a definition for every key; a remote plugin that has not loaded yet has none.
  const declared = componentDefinitions.current[definition.type] as ComponentDefinition | undefined;
  const loadStrategy = definition.loadStrategy ?? declared?.definition.loadStrategy ?? 'eager';

  return !previewMode || loadStrategy === 'eager' || visible || (loadStrategy === 'lazy' && revealed);
};

/**
 * Which layout instance these items belong to, so switching to a DIFFERENT layout remounts them (resetting their
 * internal state) — in the builder, where an author edits a shell and then views it under a page.
 *
 * Derived from the layout's identity, not from the prop's object identity. It used to be a counter bumped whenever
 * `plitziElementLayout !== previous`, and that object is rebuilt whenever the page's id or children change — which is
 * every navigation AND every edit. So the shell was torn down and rebuilt continuously while someone worked on the page
 * inside it, and two pages naming the same layout never kept it. `referenceId` (the page) is deliberately NOT part of
 * this: it is what made a navigation count as a different layout.
 */
const layoutKeyOf = (plitziElementLayout: ElementLayout | undefined): string =>
  plitziElementLayout
    ? `${plitziElementLayout.type}:${plitziElementLayout.rootId}:${plitziElementLayout.slots.join(',')}`
    : '';

/**
 * What an item is handed, one object per element of the schema for as long as it sits where it does: built again each
 * time its parent drew, every element under a parent that drew again — the section shown once hydration was over, the
 * sidebar's group opened — was handed a new object, and drew again with nothing new to draw.
 */
const itemProps = new WeakMap<Element, InternalPropsSTG1>();

const itemPropsOf = (
  el: Element,
  id: string,
  rootId: string | undefined,
  plitziElementLayout: ElementLayout | undefined
): InternalPropsSTG1 => {
  const known = itemProps.get(el);
  if (known && known.id === id && known.rootId === rootId && known.plitziElementLayout === plitziElementLayout) {
    return known;
  }

  const made: InternalPropsSTG1 = { id, rootId, plitziElementLayout };
  itemProps.set(el, made);

  return made;
};

type ItemsDrawn = {
  items: string[] | undefined;
  itemElements: readonly (Element | undefined)[];
  flags: Record<string, boolean>;
  plitziElementLayout: ElementLayout | undefined;
  children: ReactNode | ReactNode[];
  previewMode: boolean | undefined;
  rscEnabled: boolean;
  /** Whether hydration is over (always false on the server, which draws what hydration will compare). */
  mounted: boolean;
  layoutKeyIdentifier: string;
  isSlot: boolean;
  layoutBody: ReactNode;
  registered: ElementRegistrySnapshot['components'];
  installed: ElementRegistrySnapshot['plugins'];
  /** The server elements here drawn apart from a kept shell (`SSRRscData.drawnApart`): the page server's alone. */
  drawnApart: readonly string[];
};

/** The element's items as React nodes, with the layout's body in a slot and the children handed to the element. */
const drawItems = ({
  items,
  itemElements,
  flags,
  plitziElementLayout,
  children,
  previewMode,
  rscEnabled,
  mounted,
  layoutKeyIdentifier,
  isSlot,
  layoutBody,
  registered,
  installed,
  drawnApart
}: ItemsDrawn): ReactNode | undefined => {
  // Process items
  const itemsParsed: ReactNode[] = (items ?? [])
    // An item may name an element that is gone (deleted under it, a component since changed): the path reads nothing.
    .map((itemId, index): { itemId: string; el: Element | undefined } => ({ itemId, el: itemElements[index] }))
    .filter((entry): entry is { itemId: string; el: Element } => {
      const { el } = entry;
      if (!el) {
        return false;
      }

      // A gated item whose flag says no is not built at all — in the builder too, where forcing a flag is how an
      // author sees the other side of it. Unlike a hidden item, none of it is in the markup.
      if (!passesFlagGate(el.definition.flag, flags)) {
        return false;
      }

      if (!previewMode || !rscEnabled) {
        return true;
      }

      const runtime = el.definition.runtime ?? 'shared';
      if (!mounted && runtime === 'client') {
        return false;
      }

      return true;
    })
    .map(({ itemId, el }) => {
      const { rootId, type, runtime } = el.definition;
      const finalRootId = plitziElementLayout ? plitziElementLayout.rootId : rootId;

      /**
       * Whether this browser can render the element itself.
       *
       * Everything the SDK ships can; a plugin registered only on the server cannot, and for that one the server's
       * markup is the only thing there is. Asked rather than assumed, because the answer decides whether a server
       * element stays frozen for the life of the page or only until hydration is over.
       */
      // The registry's type promises a component for every key; only asking it what it HOLDS tells the truth.
      const renderable = type in registered.current || !!getRemoteSettings({ type, plugins: installed });

      const item = pluginSelector({
        key: !previewMode && plitziElementLayout ? `${itemId}_${layoutKeyIdentifier}` : itemId,
        type,
        internalProps: itemPropsOf(el, itemId, finalRootId, plitziElementLayout),
        components: registered.current,
        plugins: installed
      });

      /**
       * A server element is drawn by the browser too, from the payload the server drew it with — and frozen only when
       * this browser has no component for it.
       *
       * It used to be frozen for hydration: the first client render replayed the server's markup from the DOM
       * (`RootElement` marks the server-rendered root with `data-rsc-id` for the shell to find), and the element took
       * over on the render right after. Frozen markup is not React's, so nothing inside it has a handler — a pager
       * under a server-driven provider did nothing, its `loadMore` / `goToPage` / `writeRecord` never fired — which is
       * why it could not stay frozen. But the takeover was a swap: the frozen copy unmounted, the element mounted, and
       * everything under it was new DOM. What keeps a credential on the server is `space.rscData` running there, not
       * whether the browser mounts what it already has the data for: so it mounts it from the start, by hydrating.
       *
       * The exception is the element this browser has no component for — a plugin registered on the server alone —
       * whose markup is all there is: that one stays frozen for the life of the page.
       */
      // The shell stays around the element on both sides of hydration, under the same key: wrapped while hydrating
      // and not after, the element changed type and key the moment hydration was over, and React tore down everything
      // under it to build it again.
      //
      // And an element this browser can draw is never frozen at all: it hydrates over the server's markup, from the
      // payload the server drew it with, like any other element. Frozen until hydration was over and swapped for
      // itself right after, its markup was thrown away and built again — the same nodes to the eye, but new ones: every
      // animation under a provider started twice on every load, every image in it was decoded again.
      //
      if (rscEnabled && runtime === 'server' && previewMode && !isServer) {
        return (
          <ServerStaticShell key={itemId} id={itemId} frozen={!renderable}>
            {item}
          </ServerStaticShell>
        );
      }

      // Drawn apart from a kept shell (`SSRRscData.drawnApart`): a boundary of its own on the page server alone, where
      // the shell is drawn without it and each visit resumes it — never one inside another's, which the resume draws
      // whole. The page leaves without it (`spliceBranches`), and the browser hydrates the element with the rest.
      if (drawnApart.includes(itemId)) {
        return (
          <Suspense key={itemId} fallback={null}>
            <DrawnApartContext value>{item}</DrawnApartContext>
          </Suspense>
        );
      }

      return item;
    });

  if (isSlot) {
    itemsParsed.push(<Fragment key={LAYOUT_BODY_KEY}>{layoutBody}</Fragment>);
  }

  if (Array.isArray(children)) {
    itemsParsed.push(...children.filter(isValidElement));
  } else if (isValidElement(children)) {
    itemsParsed.push(<Fragment key={CHILDREN_KEY}>{children}</Fragment>);
  }

  if (!items) {
    return undefined;
  }

  return itemsParsed.length === 1 ? itemsParsed[0] : itemsParsed;
};

const useInternalItemsInBrowser = ({
  id,
  store,
  flags,
  definition,
  plitziElementLayout,
  children,
  previewMode,
  visible = true
}: InternalItemsProps) => {
  const { items } = definition;
  useItemGates(store, items, previewMode !== true);
  // Read as the element renders, and not followed: each item is an element that follows itself. A subscription each,
  // these were two of the seven an element held; what changes them (an item added) renders this element anyway.
  const read = (items ?? []).map(itemId => store.getPath(`schema.flat.${itemId}`));
  const itemsRef = useRef(read);
  if (!sameElements(itemsRef.current, read)) {
    itemsRef.current = read;
  }

  const itemElements = itemsRef.current;
  const rscEnabled = store.getPath('rsc.enabled') === true;
  const kept = use(ElementRegistryContext);
  const registry = previewMode === true ? kept : undefined;
  const followsRegistry = registry !== undefined;
  const itemTypesKey = itemElements.map((el: Element | undefined) => el?.definition.type ?? '').join('|');
  const heldNow = () => (registry ? typesHeldIn(itemTypesKey, registry.get()) : '');
  const itemTypesHeld = useSyncExternalStore(registry ? registry.subscribe : storeSubscriber, heldNow, heldNow);
  const { components, componentDefinitions, plugins } = useRegistries(registry);
  const hasItems = plitziElementLayout || children || items?.length;
  /**
   * Whether this element has ever been shown, for `lazy`.
   *
   * A ref written during the render rather than state, because it must be true on the very render that reveals the
   * element — state would need a commit first, so the reveal would draw an empty modal and fill it a frame later.
   * The write is idempotent (it only ever goes false → true), so a double render under StrictMode reaches the same
   * answer, and it never has to schedule anything: the render that flips it is already happening, driven by the
   * `visibility` change that flipped it.
   */
  const revealed = useRef(false);
  if (visible) {
    revealed.current = true;
  }

  const mountItems = mountsItems(definition, componentDefinitions, previewMode, visible, revealed.current);
  const layoutKeyIdentifier = layoutKeyOf(plitziElementLayout);

  /**
   * Whether hydration is over, for the items that draw differently once it is: a `runtime: 'client'` one the server
   * left out. A `runtime: 'server'` one draws the same on both sides of it.
   *
   * `useSyncExternalStore` with a server snapshot unlike the client's: React draws the server's during hydration, then
   * draws the element again — synchronously, before the browser paints. Asked of every element with items, that was
   * every container of the page drawn a second time in one task right after hydrating: the largest long task of a
   * landing page on a phone. Only an element with such an item asks; the rest read the server's answer throughout.
   */
  const switchesOnMount =
    previewMode === true &&
    rscEnabled &&
    // An item naming an element that is gone reads nothing, whatever the path's type says.
    itemElements.some((el: Element | undefined) => el?.definition.runtime === 'client');
  const mounted = useSyncExternalStore(storeSubscriber, switchesOnMount ? snapshot : serverSnapshot, serverSnapshot);
  const isSlot = plitziElementLayout?.slots.includes(id) ?? false;
  const layoutBody = useLayoutBody(isSlot ? id : undefined);

  // What of the registries these items draw from: on a published page, which of their types each holds; in the builder,
  // the registries themselves.
  const registryRef = useRef({ components, plugins });
  registryRef.current = { components, plugins };
  const componentsDependency = followsRegistry ? itemTypesHeld : components;
  const pluginsDependency = followsRegistry ? itemTypesHeld : plugins;

  return useMemo<ReactNode | undefined>(() => {
    if (!hasItems || !mountItems) {
      return undefined;
    }

    // The registries as they are now: what of them these items depend on is in the dependencies below.
    const { components: registered, plugins: installed } = registryRef.current;

    return drawItems({
      items,
      itemElements,
      flags,
      plitziElementLayout,
      children,
      previewMode,
      rscEnabled,
      mounted,
      layoutKeyIdentifier,
      isSlot,
      layoutBody,
      registered,
      installed,
      // A browser draws no boundary of the page server's: it hydrates the page as one render.
      drawnApart: NO_IDS
    });
    // The registries are read through `registryRef`; what of them these items depend on is `*Dependency`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    hasItems,
    mountItems,
    items,
    flags,
    plitziElementLayout,
    children,
    itemElements,
    previewMode,
    rscEnabled,
    mounted,
    layoutKeyIdentifier,
    componentsDependency,
    pluginsDependency,
    isSlot,
    layoutBody
  ]);
};

/**
 * The same on the server, which draws a page once and follows nothing: the items as they are, with no memo to keep them
 * by, no registry followed and hydration never over. The browser's asked every element with items for a subscription
 * to the registry and the hydration — and for the string of its item types each needed — on a page of hundreds.
 */
const useInternalItemsOnServer = ({
  id,
  store,
  flags,
  definition,
  plitziElementLayout,
  children,
  previewMode,
  visible = true
}: InternalItemsProps) => {
  const { items } = definition;
  const kept = use(ElementRegistryContext);
  const { components, componentDefinitions, plugins } = useRegistries(previewMode === true ? kept : undefined);
  const isSlot = plitziElementLayout?.slots.includes(id) ?? false;
  const layoutBody = useLayoutBody(isSlot ? id : undefined);
  const withinDrawnApart = use(DrawnApartContext);
  const hasItems = plitziElementLayout || children || items?.length;
  // Drawn once: an element is revealed on this render if it is visible on it.
  if (!hasItems || !mountsItems(definition, componentDefinitions, previewMode, visible, visible)) {
    return undefined;
  }

  return drawItems({
    items,
    itemElements: (items ?? []).map(itemId => store.getPath(`schema.flat.${itemId}`)),
    flags,
    plitziElementLayout,
    children,
    previewMode,
    rscEnabled: store.getPath('rsc.enabled') === true,
    mounted: false,
    layoutKeyIdentifier: layoutKeyOf(plitziElementLayout),
    isSlot,
    layoutBody,
    registered: components,
    installed: plugins,
    drawnApart: withinDrawnApart ? [] : (store.getPath('rsc.drawnApart') ?? [])
  });
};

// Chosen once, as the module loads: a page is drawn on the server or in a browser for the whole life of the process.
const useInternalItems = isServer ? useInternalItemsOnServer : useInternalItemsInBrowser;

const NO_FLAGS: Record<string, boolean> = {};

/**
 * What `useInternalItems` reads its items from, for a part that draws an element's items without being the element — a
 * slot of a component, a withheld page's stand-in. An element reads the flags with its other values (`useElementInternal`).
 */
export const useItemsSources = (): { store: StoreApi<CommonState>; flags: Record<string, boolean> } => {
  const store = useStoreById<CommonState>();
  const [flags = NO_FLAGS] = useCommonStore('runtime.sources.flags', { store });

  return { store, flags };
};

export default useInternalItems;
