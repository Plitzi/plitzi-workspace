import { useEffect, useState } from 'react';

/**
 * Whether ⌥ (Alt) is held now — read off every key and every move of the pointer, which says it too: a key-up lost
 * (⌥ let go in another window, or after a shortcut the browser kept) is set right by the next move — and let go of when
 * the window loses the focus.
 */
const useAltHeld = (): boolean => {
  const [held, setHeld] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent | PointerEvent) => setHeld(e.altKey);
    const handleBlur = () => setHeld(false);

    window.addEventListener('keydown', handleKey);
    window.addEventListener('keyup', handleKey);
    window.addEventListener('pointermove', handleKey);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('keyup', handleKey);
      window.removeEventListener('pointermove', handleKey);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  return held;
};

export default useAltHeld;
