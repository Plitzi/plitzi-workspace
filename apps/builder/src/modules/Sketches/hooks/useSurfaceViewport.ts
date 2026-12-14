import { useCallback, useEffect, useRef, useState } from 'react';

import { isTyping } from '../helpers/keys';
import { followPointer } from '../helpers/pointer';
import { fitViewport, wheelZoomFactor, zoomAround } from '../helpers/viewport';

import type { Box } from '../helpers/snapping';
import type { Viewport } from '../helpers/viewport';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';

/** A line of a wheel that counts in lines rather than pixels (Firefox with a mouse), in pixels. */
const LINE = 16;

/** What the wheel and the pinch asked since the view was last drawn: drawn once a frame, all of it. */
type Asked = { dx: number; dy: number; factor: number; origin: { x: number; y: number } };

/** Safari's pinch: a gesture with a scale, never a wheel with ⌘ as other browsers report it. */
type GestureEvent = UIEvent & { scale: number; clientX: number; clientY: number };

const isGesture = (event: Event): event is GestureEvent => 'scale' in event && typeof event.scale === 'number';

export type UseSurfaceViewport = {
  /** The surface's element, once it is there. */
  surface: RefObject<HTMLDivElement | null>;
  /** Hands the surface's element to the viewport: what its wheel, pinch and size are read from. */
  attach: (element: HTMLDivElement | null) => void;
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
  /** Pan by dragging the empty surface. */
  handlePanStart: (e: ReactPointerEvent<HTMLElement>) => void;
  /** Pan from anywhere, before what is under the pointer hears it: the middle button, space held, the hand. */
  handlePanCapture: (e: ReactPointerEvent<HTMLElement>) => void;
  /** Space is held, or the hand is in use: what the pointer shows. */
  grabbing: boolean;
  /** The last pan moved: a click that ends one is not a click on what it ended over. */
  panned: RefObject<boolean>;
};

/**
 * Where the sketch is looked at, as on Pizarra and Figma: two fingers or the wheel pan (Shift across), ⌘/Ctrl + wheel
 * or a pinch zooms around the pointer, so what is under it stays under it; space held, the middle button or the hand
 * drag the view from anywhere, and the empty ground drags it too.
 */
const useSurfaceViewport = (
  hand = false,
  /** The person moved the view themselves — a wheel, a pinch, a drag: following someone ends. */
  onLook?: () => void
): UseSurfaceViewport => {
  const looked = useRef(onLook);
  useEffect(() => {
    looked.current = onLook;
  }, [onLook]);
  const surface = useRef<HTMLDivElement | null>(null);
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const [viewport, setViewport] = useState<Viewport>({ x: 48, y: 48, zoom: 0.5 });
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [spaceHeld, setSpaceHeld] = useState(false);
  /** A drag of the view is under way: nothing under the pointer answers it. */
  const [panning, setPanning] = useState(false);
  const panned = useRef(false);

  const attach = useCallback((next: HTMLDivElement | null) => {
    surface.current = next;
    setElement(next);
  }, []);

  const originOf = useCallback((clientX: number, clientY: number) => {
    const rect = surface.current?.getBoundingClientRect();

    return { x: clientX - (rect?.left ?? 0), y: clientY - (rect?.top ?? 0) };
  }, []);

  useEffect(() => {
    if (!element) {
      return undefined;
    }

    // A trackpad sends a wheel or a gesture event many times a frame: what they ask is summed and drawn once a frame,
    // so the view follows the fingers without drawing the sketch more often than the screen does.
    let asked: Asked | undefined;
    let frame = 0;
    const draw = () => {
      frame = 0;
      const { dx, dy, factor, origin } = asked ?? { dx: 0, dy: 0, factor: 1, origin: { x: 0, y: 0 } };
      asked = undefined;
      setViewport(current => zoomAround({ ...current, x: current.x - dx, y: current.y - dy }, factor, origin));
    };
    const ask = (dx: number, dy: number, factor: number, origin: { x: number; y: number }) => {
      looked.current?.();
      asked = { dx: (asked?.dx ?? 0) + dx, dy: (asked?.dy ?? 0) + dy, factor: (asked?.factor ?? 1) * factor, origin };
      frame ||= requestAnimationFrame(draw);
    };

    // Not React's onWheel: it is passive, and the page behind would scroll or zoom with the sketch.
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const origin = originOf(e.clientX, e.clientY);
      if (e.ctrlKey || e.metaKey) {
        ask(0, 0, wheelZoomFactor(e.deltaY, e.deltaMode), origin);

        return;
      }

      const scale = e.deltaMode === 1 ? LINE : 1;
      ask((e.shiftKey ? e.deltaY : e.deltaX) * scale, (e.shiftKey ? 0 : e.deltaY) * scale, 1, origin);
    };

    let gestureFrom = 1;
    const handleGestureStart = (e: Event) => {
      e.preventDefault();
      gestureFrom = 1;
    };
    const handleGestureChange = (e: Event) => {
      if (!isGesture(e)) {
        return;
      }

      e.preventDefault();
      const factor = e.scale / gestureFrom;
      gestureFrom = e.scale;
      ask(0, 0, factor, originOf(e.clientX, e.clientY));
    };

    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    element.addEventListener('wheel', handleWheel, { passive: false });
    element.addEventListener('gesturestart', handleGestureStart, { passive: false });
    element.addEventListener('gesturechange', handleGestureChange, { passive: false });

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      element.removeEventListener('wheel', handleWheel);
      element.removeEventListener('gesturestart', handleGestureStart);
      element.removeEventListener('gesturechange', handleGestureChange);
    };
  }, [element, originOf]);

  // Space held is the hand for as long as it is held — never while somebody types.
  useEffect(() => {
    const handleDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat && !isTyping(e.target)) {
        // A focused button is still pressed by space; anywhere else it would scroll the page.
        if (!(e.target instanceof HTMLButtonElement)) {
          e.preventDefault();
        }

        setSpaceHeld(true);
      }
    };
    const handleUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpaceHeld(false);
      }
    };
    const handleBlur = () => setSpaceHeld(false);
    window.addEventListener('keydown', handleDown);
    window.addEventListener('keyup', handleUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('keydown', handleDown);
      window.removeEventListener('keyup', handleUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  const zoomBy = useCallback(
    (factor: number, origin?: { clientX: number; clientY: number }) => {
      const rect = surface.current?.getBoundingClientRect();
      const point = origin
        ? originOf(origin.clientX, origin.clientY)
        : { x: (rect?.width ?? 0) / 2, y: (rect?.height ?? 0) / 2 };
      setViewport(current => zoomAround(current, factor, point));
    },
    [originOf]
  );

  const zoomTo = useCallback((zoom: number) => {
    const rect = surface.current?.getBoundingClientRect();
    const point = { x: (rect?.width ?? 0) / 2, y: (rect?.height ?? 0) / 2 };
    setViewport(current => zoomAround(current, zoom / current.zoom, point));
  }, []);

  const fit = useCallback((box: Box) => {
    const rect = surface.current?.getBoundingClientRect();
    if (rect && rect.width > 0 && rect.height > 0) {
      setViewport(fitViewport(box, { width: rect.width, height: rect.height }));
    }
  }, []);

  const centerOn = useCallback((x: number, y: number) => {
    const rect = surface.current?.getBoundingClientRect();
    setViewport(current => ({
      ...current,
      x: (rect?.width ?? 0) / 2 - x * current.zoom,
      y: (rect?.height ?? 0) / 2 - y * current.zoom
    }));
  }, []);

  const toSketch = useCallback(
    (clientX: number, clientY: number) => {
      const point = originOf(clientX, clientY);

      return { x: (point.x - viewport.x) / viewport.zoom, y: (point.y - viewport.y) / viewport.zoom };
    },
    [originOf, viewport]
  );

  const pan = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    looked.current?.();
    panned.current = false;
    setPanning(true);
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
    const handleUp = () => setPanning(false);
    followPointer(e, handleMove, handleUp);
  }, []);

  const handlePanCapture = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      if (e.button === 1 || (e.button === 0 && (spaceHeld || hand))) {
        pan(e);
      }
    },
    [hand, pan, spaceHeld]
  );

  const handlePanStart = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      if (e.button === 0 && e.target === e.currentTarget) {
        pan(e);
      }
    },
    [pan]
  );

  return {
    surface,
    attach,
    viewport,
    zoomTo,
    zoomBy,
    fit,
    centerOn,
    size,
    toSketch,
    handlePanStart,
    handlePanCapture,
    grabbing: spaceHeld || hand || panning,
    panned
  };
};

export default useSurfaceViewport;
