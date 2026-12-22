import { useMemo } from 'react';

import { useCommonStore } from './storeHooks';

import type { RenderSettings } from '../types';

/** The surface a schema renders on when nobody said otherwise: a live, non-debug space rendered in place. Each surface
 *  seeds `render` at its own store root with these plus whatever it actually is (the builder, for one, is not
 *  preview by default) — this is the floor, so no read site carries its own idea of the default. */
export const DEFAULT_RENDER_SETTINGS: Required<RenderSettings> = {
  previewMode: true,
  debugMode: false,
  builder: false,
  renderMode: 'raw',
  environment: 'main',
  isHydrating: false,
  hydrated: false,
  overQuota: false,
  maintenance: false,
  unavailable: false,
  quotaNear: false,
  badge: false,
  testAttributes: true,
  ownsHead: true,
  untitledPages: false,
  enclosed: false
};

/** Reads `render` from the nearest store, filled in. Returns every key defined, so call sites destructure without
 *  restating a default — and a tree that never seeded it (a standalone element, a test) still renders.
 *
 *  A nested scope that seeds `render` SHADOWS the whole slice — reads do not fall through key by key, whichever way
 *  they are written — so a subtree that overrides one flag must restate the rest ({@link useRenderOverride}). */
const useRenderSettings = (): Required<RenderSettings> => {
  const [
    [
      previewMode,
      debugMode,
      builder,
      renderMode,
      environment,
      isHydrating,
      hydrated,
      overQuota,
      maintenance,
      unavailable,
      quotaNear,
      badge,
      testAttributes,
      ownsHead,
      untitledPages,
      enclosed
    ]
  ] = useCommonStore([
    'render.previewMode',
    'render.debugMode',
    'render.builder',
    'render.renderMode',
    'render.environment',
    'render.isHydrating',
    'render.hydrated',
    'render.overQuota',
    'render.maintenance',
    'render.unavailable',
    'render.quotaNear',
    'render.badge',
    'render.testAttributes',
    'render.ownsHead',
    'render.untitledPages',
    'render.enclosed'
  ]);

  return useMemo(
    () => ({
      previewMode: previewMode ?? DEFAULT_RENDER_SETTINGS.previewMode,
      debugMode: debugMode ?? DEFAULT_RENDER_SETTINGS.debugMode,
      builder: builder ?? DEFAULT_RENDER_SETTINGS.builder,
      renderMode: renderMode ?? DEFAULT_RENDER_SETTINGS.renderMode,
      environment: environment ?? DEFAULT_RENDER_SETTINGS.environment,
      isHydrating: isHydrating ?? DEFAULT_RENDER_SETTINGS.isHydrating,
      hydrated: hydrated ?? DEFAULT_RENDER_SETTINGS.hydrated,
      overQuota: overQuota ?? DEFAULT_RENDER_SETTINGS.overQuota,
      maintenance: maintenance ?? DEFAULT_RENDER_SETTINGS.maintenance,
      unavailable: unavailable ?? DEFAULT_RENDER_SETTINGS.unavailable,
      quotaNear: quotaNear ?? DEFAULT_RENDER_SETTINGS.quotaNear,
      badge: badge ?? DEFAULT_RENDER_SETTINGS.badge,
      testAttributes: testAttributes ?? DEFAULT_RENDER_SETTINGS.testAttributes,
      ownsHead: ownsHead ?? DEFAULT_RENDER_SETTINGS.ownsHead,
      untitledPages: untitledPages ?? DEFAULT_RENDER_SETTINGS.untitledPages,
      enclosed: enclosed ?? DEFAULT_RENDER_SETTINGS.enclosed
    }),
    [
      previewMode,
      debugMode,
      builder,
      renderMode,
      environment,
      isHydrating,
      hydrated,
      overQuota,
      maintenance,
      unavailable,
      quotaNear,
      badge,
      testAttributes,
      ownsHead,
      untitledPages,
      enclosed
    ]
  );
};

/** Builds the value for a `<StoreProvider inherit="live">` that renders a subtree under different settings — the
 *  builder's preview pane being preview whatever the editor's own toggle says. Carries the surrounding settings over
 *  explicitly, because the scope shadows the slice: what an override leaves out is NOT inherited, it is lost.
 *
 *  `inherit="live"` is not optional. A nexus scope inherits nothing by default, so without it the subtree sees a store
 *  holding `render` and nothing else — no `schema`, no `style` — and every element in it fails to find itself.
 *
 *  `overrides` has to be referentially stable (a module-level constant), like any memo input. */
export const useRenderOverride = (overrides: RenderSettings) => {
  const settings = useRenderSettings();

  return useMemo(() => ({ render: { ...settings, ...overrides } }), [settings, overrides]);
};

export default useRenderSettings;
