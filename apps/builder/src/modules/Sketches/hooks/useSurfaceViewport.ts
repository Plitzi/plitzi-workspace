import { useCallback, useEffect, useRef, useState } from 'react';

import { fitViewport, zoomAround } from '../helpers/viewport';

import type { Box } from '../helpers/snapping';
import type { Viewport } from '../helpers/viewport';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';

/** How much one notch of the wheel, or a pinch's step, zooms. */
const WHEEL_ZOOM = 0.01;

export type UseSurfaceViewport = {
  viewport: Viewport;
  /** Zoom to `zoom` around the surface's middle. */
  zoomTo: (zoom: number) => void;
  /** Zoom by `factor` around the surface's middle, or a point on screen. */
  zoomBy: (factor: number, origin?: { clientX: number; clientY: number }) => void;
  /** Show `box` (page pixels on the sketch) whole. */
  fit: (box: Box) => void;
  /** Look at a point of the sketch, at the zoom it is at. */
  centerOn: (x: number, y: number) => void;
  /** The surface's size on screen. */
  size: { width: number; height: number };
  /** A point on screen, on the sketch. */
  toSketch: (clientX: number, clientY: number) => { x: number; y: number };
  /** Pan by dragging: on the empty surface, or with the middle button anywhere. */
  handlePanStart: (e: ReactPointerEvent<HTMLElement>) => void;
  /** The last pan moved: a click that ends one is not a click on what it ended over. */
  panned: RefObject<boolean>;
};

/**
 * Where the sketch is looked at: scrolled to pan, ⌘/Ctrl + wheel — or a pinch, which browsers report the same way — to
 * zoom around the pointer, so what is under it stays under it.
 */
const useSurfaceViewport = (surface: RefObject<HTMLElement | null>): UseSurfaceViewport => {
  const [viewport, setViewport] = useState<Viewport>({ x: 48, y: 48, zoom: 0.5 });
  const panned = useRef(false);

  const originOf = useCallback(
    (clientX: number, clientY: number) => {
      const rect = surface.current?.getBoundingClientRect();

      return { x: clientX - (rect?.left ?? 0), y: clientY - (rect?.top ?? 0) };
    },
    [surface]
  );

  useEffect(() => {
    const element = surface.current;
    if (!element) {
      return undefined;
    }

    // Not React's onWheel: it is passive, and the page behind would scroll or zoom with the sketch.
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        const origin = originOf(e.clientX, e.clientY);
        setViewport(current => zoomAround(current, Math.exp(-e.deltaY * WHEEL_ZOOM), origin));

        return;
      }

      setViewport(current => ({ ...current, x: current.x - e.deltaX, y: current.y - e.deltaY }));
    };

    element.addEventListener('wheel', handleWheel, { passive: false });

    return () => element.removeEventListener('wheel', handleWheel);
  }, [originOf, surface]);

  const zoomBy = useCallback(
    (factor: number, origin?: { clientX: number; clientY: number }) => {
      const rect = surface.current?.getBoundingClientRect();
      const point = origin
        ? originOf(origin.clientX, origin.clientY)
        : { x: (rect?.width ?? 0) / 2, y: (rect?.height ?? 0) / 2 };
      setViewport(current => zoomAround(current, factor, point));
    },
    [originOf, surface]
  );

  const zoomTo = useCallback(
    (zoom: number) => {
      const rect = surface.current?.getBoundingClientRect();
      const point = { x: (rect?.width ?? 0) / 2, y: (rect?.height ?? 0) / 2 };
      setViewport(current => zoomAround(current, zoom / current.zoom, point));
    },
    [surface]
  );

  const fit = useCallback(
    (box: Box) => {
      const rect = surface.current?.getBoundingClientRect();
      if (rect && rect.width > 0 && rect.height > 0) {
        setViewport(fitViewport(box, { width: rect.width, height: rect.height }));
      }
    },
    [surface]
  );

  const centerOn = useCallback(
    (x: number, y: number) => {
      const rect = surface.current?.getBoundingClientRect();
      setViewport(current => ({
        ...current,
        x: (rect?.width ?? 0) / 2 - x * current.zoom,
        y: (rect?.height ?? 0) / 2 - y * current.zoom
      }));
    },
    [surface]
  );

  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const element = surface.current;
    if (!element) {
      return undefined;
    }

    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);

    return () => observer.disconnect();
  }, [surface]);

  const toSketch = useCallback(
    (clientX: number, clientY: number) => {
      const point = originOf(clientX, clientY);

      return { x: (point.x - viewport.x) / viewport.zoom, y: (point.y - viewport.y) / viewport.zoom };
    },
    [originOf, viewport]
  );

  const handlePanStart = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    const onSurface = e.target === e.currentTarget;
    if (e.button !== 1 && !(e.button === 0 && onSurface)) {
      return;
    }

    e.preventDefault();
    panned.current = false;
    let lastX = e.clientX;
    let lastY = e.clientY;
    const handleMove = (move: PointerEvent) => {
      const dx = move.clientX - lastX;
      const dy = move.clientY - lastY;
      lastX = move.clientX;
      lastY = move.clientY;
      if (dx !== 0 || dy !== 0) {
        panned.current = true;
        setViewport(current => ({ ...current, x: current.x + dx, y: current.y + dy }));
      }
    };
    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  }, []);

  return { viewport, zoomTo, zoomBy, fit, centerOn, size, toSketch, handlePanStart, panned };
};

export default useSurfaceViewport;
