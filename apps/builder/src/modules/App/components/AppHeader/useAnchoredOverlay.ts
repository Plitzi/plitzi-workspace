import useOverlayEscape from '@plitzi/plitzi-ui/hooks/useOverlayEscape';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

import type { CSSProperties } from 'react';

/** Between the button and its panel, and the least kept between the panel and the window's edge. */
const GAP = 6;
const MARGIN = 8;

/**
 * A panel opened under a header button — a menu, a popover: placed on the window under the button (the header's left
 * side scrolls when short of room, and would clip it), its first control focused when it opens, closed by Escape, by a
 * press outside it — in the canvas's frame too — and by `close`.
 */
const useAnchoredOverlay = (align: 'start' | 'end', focusSelector: string) => {
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState<CSSProperties>({});
  const buttonRef = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // What closes it by its own hand — Escape, a choice — gives the focus back to its button, before what the choice opens
  // takes it: closed on nothing, a keyboard started again from the top of the window. A press elsewhere keeps its own.
  const close = useCallback(() => {
    const { activeElement } = document;
    if (activeElement === document.body || panelRef.current?.contains(activeElement)) {
      buttonRef.current?.focus();
    }

    setOpen(false);
  }, []);
  // Where the button was as it opened: what the panel is placed against, below it or — short of room — above it.
  const anchor = useRef<DOMRect | undefined>(undefined);

  useOverlayEscape(open, close);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    panelRef.current?.querySelector<HTMLElement>(focusSelector)?.focus();
    const handlePointerDown = (event: PointerEvent) => {
      // Its panel may be drawn on the window (a portal), outside the button's root: a press in it is not outside.
      if (
        event.target instanceof Node &&
        !rootRef.current?.contains(event.target) &&
        !panelRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    // A press in the canvas lands in its frame, never on this document: it is seen as the window losing focus.
    const handleBlur = () => setOpen(false);
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('blur', handleBlur);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('blur', handleBlur);
    };
  }, [focusSelector, open]);

  // Drawn, it is measured: one that would run off the bottom of the window opens above its button when there is more
  // room there, and either way never runs past the window — what does not fit scrolls. Nor past its sides.
  useLayoutEffect(() => {
    const rect = anchor.current;
    const { offsetHeight: height = 0, offsetWidth: width = 0 } = panelRef.current ?? {};
    if (!open || !rect || height === 0) {
      return;
    }

    if (align === 'end' && rect.right - width < MARGIN) {
      setPlace(({ right: _right, ...rest }) => ({ ...rest, left: MARGIN }));
    } else if (align === 'start' && rect.left + width > window.innerWidth - MARGIN) {
      setPlace(({ left: _left, ...rest }) => ({ ...rest, right: MARGIN }));
    }

    const below = window.innerHeight - rect.bottom - GAP - MARGIN;
    const above = rect.top - GAP - MARGIN;
    if (height <= below) {
      return;
    }

    setPlace(({ top: _top, bottom: _bottom, ...across }) =>
      above > below
        ? { ...across, bottom: window.innerHeight - rect.top + GAP, maxHeight: above, overflowY: 'auto' }
        : { ...across, top: rect.bottom + GAP, maxHeight: below, overflowY: 'auto' }
    );
  }, [align, open, panelRef]);

  const toggle = useCallback(() => {
    const rect = buttonRef.current?.getBoundingClientRect();
    anchor.current = rect;
    if (rect) {
      setPlace(
        align === 'start'
          ? { top: rect.bottom + GAP, left: rect.left }
          : { top: rect.bottom + GAP, right: window.innerWidth - rect.right }
      );
    }

    setOpen(value => !value);
  }, [align]);

  return { open, close, toggle, place, buttonRef, rootRef, panelRef };
};

export default useAnchoredOverlay;
