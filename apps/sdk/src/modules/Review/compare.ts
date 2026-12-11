import { isCompareCommand } from '@plitzi/sdk-shared/reviews';

import { ELEMENT_MARKER } from './helpers';

import type { CompareReport } from '@plitzi/sdk-shared/reviews';

const STYLE_ID = 'plitzi-compare-style';

/**
 * A page drawn in a builder's frame to be compared with another version of it (`?plitzi-compare=1`): it outlines the
 * elements the builder names as changed, and scrolls with the other frame. It listens to its parent alone — what it
 * is told only outlines and scrolls, never reaches the page's data — and tells it where it was scrolled to.
 */
export const mountCompare = (): void => {
  if (window.parent === window || document.getElementById(STYLE_ID)) {
    return;
  }

  const style = document.createElement('style');
  style.id = STYLE_ID;
  document.head.append(style);
  const report = (message: CompareReport) => window.parent.postMessage(message, '*');
  // Moved by the other frame: not said back, or the two would chase each other.
  let following = false;

  window.addEventListener('message', event => {
    if (event.source !== window.parent || !isCompareCommand(event.data)) {
      return;
    }

    const command = event.data;
    if (command.type === 'plitzi-compare:highlight') {
      style.textContent = command.elementIds
        .map(id => `[${ELEMENT_MARKER}="${CSS.escape(id)}"]`)
        .join(',\n')
        .concat(
          command.elementIds.length > 0
            ? ' { outline: 2px solid #f59e0b !important; outline-offset: 2px; background-color: rgb(245 158 11 / 0.08); }'
            : ''
        );

      return;
    }

    following = true;
    window.scrollTo({ left: command.x, top: command.y });
  });

  let frame = 0;
  window.addEventListener(
    'scroll',
    () => {
      if (following) {
        following = false;

        return;
      }

      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() =>
        report({ type: 'plitzi-compare:scrolled', x: window.scrollX, y: window.scrollY })
      );
    },
    { passive: true }
  );
  report({ type: 'plitzi-compare:ready' });
};
