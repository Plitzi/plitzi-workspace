import useDidUpdateEffect from '@plitzi/plitzi-ui/hooks/useDidUpdateEffect';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { isNodeTarget, nodeOf } from '@plitzi/sdk-shared/helpers';

import type { Dispatch, RefObject, SetStateAction } from 'react';

/** Where the popup is drawn — and, asked to be as wide as its trigger, its least width. */
export type FloatingPosition = { top: number; left: number; minWidth?: number };

export type UseDropdownProps = {
  ref?: RefObject<HTMLDivElement | null>;
  popupRef?: RefObject<HTMLDivElement | null>;
  open?: boolean;
  disabled?: boolean;
  loading?: boolean;
  closeOnClickPopup?: boolean;
  /**
   * Close when the pointer goes down anywhere outside the trigger and the popup. What a menu is expected to do; off by
   * default here because a caller that renders its own backdrop closes from that instead.
   */
  closeOnClickOutside?: boolean;
  placement?: 'left' | 'right' | 'top' | 'bottom';
  myWindow?: Window | null;
  offsetX?: number;
  offsetY?: number;
  onChange?: (open: boolean, isControlled: boolean) => void;
};

export type UseDropdownReturn = [
  boolean,
  Dispatch<SetStateAction<boolean>>,
  (e: React.MouseEvent) => void,
  (e: React.MouseEvent) => void,
  DOMRect | undefined,
  FloatingPosition | undefined
];

const useDropdown = ({
  ref,
  popupRef,
  open: openProp,
  placement = 'bottom',
  disabled = false,
  loading = false,
  closeOnClickPopup = true,
  closeOnClickOutside = false,
  offsetX = 0,
  offsetY = 0,
  myWindow,
  onChange
}: UseDropdownProps): UseDropdownReturn => {
  const [open, setOpen] = useState(openProp ?? false);
  const [triggerRect, setTriggerRect] = useState<DOMRect | undefined>(() => ref?.current?.getBoundingClientRect());
  const windowInstance = useMemo(() => {
    if (myWindow) {
      return myWindow;
    }

    if (typeof window !== 'undefined') {
      return window;
    }

    return null;
  }, [myWindow]);

  // Controlled from outside (`open` given), it only asks to change; otherwise it changes itself, and says so.
  const toggle = useCallback(() => {
    if (openProp !== undefined) {
      onChange?.(!open, false);

      return;
    }

    onChange?.(!open, true);
    setOpen(state => !state);
  }, [onChange, open, openProp]);

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      // The popup renders inside the trigger's element, so its clicks bubble here — and a click on a control in an
      // open menu is not a click on the button that opened it. Toggling on it closed every menu with
      // `closeOnClickPopup: false` the moment anything in it was pressed.
      if (disabled || loading || (isNodeTarget(e.target) && popupRef?.current?.contains(e.target))) {
        return;
      }

      e.stopPropagation();
      e.preventDefault();
      toggle();
    },
    [disabled, loading, popupRef, toggle]
  );

  /**
   * A choice made in the menu closes it — and is left to do what it does. It is heard on the way DOWN (the popup's
   * capture phase): a link stops its click from bubbling so a card around it does not fire too, and heard on the way up
   * a menu of links never closed. Nor is the click cancelled or stopped here: an external link must still go, a submit
   * button still submit.
   */
  const handleClickPopup = useCallback(
    // The event is not read: a click anywhere in the popup is a choice made.
    () => {
      if (disabled || loading || !closeOnClickPopup) {
        return;
      }

      toggle();
    },
    [closeOnClickPopup, disabled, loading, toggle]
  );

  useEffect(() => {
    const el = ref?.current;
    if (!el || typeof window === 'undefined' || !open) {
      return;
    }

    const updateRect = () => setTriggerRect(ref.current?.getBoundingClientRect());
    let resizeObserver: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(updateRect);
      resizeObserver.observe(el);
    }

    const view = el.ownerDocument.defaultView ?? window;
    view.addEventListener('scroll', updateRect, true);
    view.addEventListener('resize', updateRect);

    return () => {
      resizeObserver?.disconnect();
      view.removeEventListener('scroll', updateRect, true);
      view.removeEventListener('resize', updateRect);
    };
  }, [open, ref]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onChange?.(!open, openProp !== undefined);
        setOpen(state => !state);
      }
    },
    [onChange, open, openProp]
  );

  useEffect(() => {
    if (!open || disabled || !closeOnClickOutside || !windowInstance) {
      return undefined;
    }

    const handlePointerDown = (e: PointerEvent): void => {
      const target = nodeOf(e.target);
      if (!target || ref?.current?.contains(target) || popupRef?.current?.contains(target)) {
        return;
      }

      onChange?.(false, openProp === undefined);
      if (openProp === undefined) {
        setOpen(false);
      }
    };

    // Captured, so an element under the pointer that stops the event (a map, a canvas) cannot keep the menu open.
    windowInstance.addEventListener('pointerdown', handlePointerDown, true);

    return () => windowInstance.removeEventListener('pointerdown', handlePointerDown, true);
  }, [open, disabled, closeOnClickOutside, windowInstance, ref, popupRef, onChange, openProp]);

  useEffect(() => {
    if (!open || disabled) {
      return;
    }

    const view = ref?.current?.ownerDocument.defaultView ?? window;
    view.addEventListener('keydown', handleKeyDown);

    return () => {
      view.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, handleKeyDown, disabled, ref]);

  const calculatePosition = useCallback(
    (popupRect: DOMRect): FloatingPosition | undefined => {
      if (!triggerRect || !windowInstance) {
        return;
      }

      const vw = windowInstance.innerWidth;
      const vh = windowInstance.innerHeight;
      let top = 0;
      let left = 0;

      switch (placement) {
        case 'top':
          top = triggerRect.top - popupRect.height;
          left = triggerRect.left;
          break;
        case 'bottom':
          top = triggerRect.bottom;
          left = triggerRect.left;
          break;
        case 'left':
          top = triggerRect.top;
          left = triggerRect.left - popupRect.width;
          break;
        case 'right':
          top = triggerRect.top;
          left = triggerRect.right;
          break;
        default:
          top = triggerRect.bottom;
          left = triggerRect.left;
      }

      if (placement === 'bottom') {
        top += offsetY;
        left += offsetX;
      } else if (placement === 'top') {
        top -= offsetY;
        left += offsetX;
      } else if (placement === 'left') {
        top += offsetY;
        left -= offsetX;
      } else if ((placement as string) === 'right') {
        top += offsetY;
        left += offsetX;
      }

      // Clamp to viewport (edge handling)
      if (placement === 'bottom' || placement === 'top') {
        // Horizontal clamping with edge-aware alignment
        if (left + popupRect.width > vw) {
          left = triggerRect.right - popupRect.width;
        } else if (left < 0) {
          left = triggerRect.left;
        }

        // Vertical clamping within viewport
        top = Math.max(0, Math.min(vh - popupRect.height, top));
      } else if (placement === 'left' || (placement as string) === 'right') {
        // Vertical clamping with edge-aware alignment
        if (top + popupRect.height > vh) {
          top = triggerRect.bottom - popupRect.height;
        } else if (top < 0) {
          top = triggerRect.top;
        }

        // Horizontal clamping within viewport
        left = Math.max(0, Math.min(vw - popupRect.width, left));
      } else {
        // For other placements, clamp both horizontally and vertically within viewport
        top = Math.max(0, Math.min(vh - popupRect.height, top));
        left = Math.max(0, Math.min(vw - popupRect.width, left));
      }

      return { top, left };
    },
    [triggerRect, windowInstance, placement, offsetY, offsetX]
  );

  useDidUpdateEffect(() => {
    setOpen(openProp ?? false);
  }, [openProp]);

  const floatingPosition = useMemo<FloatingPosition | undefined>(() => {
    if (!open || !ref?.current) {
      return;
    }

    if (!popupRef?.current) {
      return;
    }

    const popupRect = popupRef.current.getBoundingClientRect();

    return calculatePosition(popupRect);
  }, [open, ref, popupRef, calculatePosition]);

  return [open, setOpen, handleClick, handleClickPopup, triggerRect, floatingPosition];
};

export default useDropdown;
